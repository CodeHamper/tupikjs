import type { HTTPMethod } from '../types.js';

/**
 * Names of a captured value. `__proto__` is refused because `params['__proto__'] = value` calls the prototype setter
 * and drops the value; `constructor` and `prototype` because code that copies or merges params by key can reach a
 * prototype through them.
 */
const PARAM_NAME = /^(?!(?:__proto__|constructor|prototype)$)[A-Za-z0-9_]+$/;
/** Longer paths are matched but never cached (bounds cache memory per entry). */
const MAX_CACHED_PATH = 256;

interface StaticChild<T> {
  readonly segment: string;
  readonly node: RadixNode<T>;
}

interface CacheEntry<T> {
  readonly names: readonly (string | undefined)[];
  readonly starts: Int32Array;
  readonly ends: Int32Array;
  readonly value: T | undefined;
  readonly wildcard: boolean;
  /** Decoded params memoized on first `params()` call (never handed out directly). */
  params: Record<string, string> | undefined;
  /** Second-chance bit set on hits; cleared (and the entry requeued) on eviction. */
  referenced: boolean;
}

export interface RadixRouterOptions {
  /** Maximum cached paths per method. `0` disables the cache. */
  readonly cacheSize?: number;
}

export interface RouteMatch<T> {
  readonly value: T;
  readonly params: Record<string, string>;
}

export interface CacheStats {
  hits: number;
  misses: number;
  evictions: number;
}

/**
 * Percent-decodes a captured segment. Segments without `%` are returned as-is,
 * so the common case stays allocation-free beyond the slice itself.
 * Malformed sequences throw a `URIError`; the app engine maps it to 400.
 */
export function decodeParam(raw: string): string {
  return raw.indexOf('%') === -1 ? raw : decodeURIComponent(raw);
}

/** Percent-encoded `/`, `\\` and NUL: decoded, they turn a captured value into a path traversal. */
const ENCODED_SEPARATOR = /%(?:2f|5c|00)/gi;

/**
 * Decodes a captured value (single param or wildcard) but keeps `%2F`, `%5C`
 * and `%00` encoded (uppercased), so `..%2F..%2Fetc` or `..%5C..` cannot turn
 * into a `../` or `..\\` path, and no NUL reaches file APIs. `rawParam`
 * exposes the capture exactly as received.
 */
function decodeCapture(raw: string): string {
  if (raw.indexOf('%') === -1) return raw;
  // `%252F` decodes back to the literal `%2F`: one `decodeURIComponent` call, no split.
  return decodeURIComponent(raw.replace(ENCODED_SEPARATOR, (match) => '%25' + match.slice(1).toUpperCase()));
}

/**
 * Mutable match buffers. `createState` sizes them once so the hot path
 * (`matchInto`) never allocates in steady state. The buffers grow on demand
 * when a route with more parameters is inserted after the state was created.
 */
export class MatchState<T> {
  names: (string | undefined)[];
  starts: Int32Array;
  ends: Int32Array;
  count = 0;
  value: T | undefined = undefined;
  /** True when the last recorded parameter is a wildcard capture. */
  wildcard = false;
  #path = '';
  #entry: CacheEntry<T> | undefined = undefined;

  constructor(maxParams: number) {
    this.names = new Array<string | undefined>(maxParams);
    this.starts = new Int32Array(maxParams);
    this.ends = new Int32Array(maxParams);
  }

  reset(path: string): void {
    this.#path = path;
    this.count = 0;
    this.value = undefined;
    this.wildcard = false;
    this.#entry = undefined;
  }

  /** @internal Links the cache entry the current match came from (memoizes params). */
  bind(entry: CacheEntry<T>): void {
    this.#entry = entry;
  }

  record(name: string, start: number, end: number): void {
    if (this.count >= this.starts.length) this.#grow(this.count + 1);
    this.names[this.count] = name;
    this.starts[this.count] = start;
    this.ends[this.count] = end;
    this.count += 1;
  }

  load(
    names: readonly (string | undefined)[],
    starts: Int32Array,
    ends: Int32Array,
    value: T | undefined,
    wildcard = false,
  ): void {
    const count = names.length;
    if (count > this.starts.length) this.#grow(count);
    for (let i = 0; i < count; i += 1) {
      this.names[i] = names[i];
    }
    this.starts.set(starts);
    this.ends.set(ends);
    this.count = count;
    this.value = value;
    this.wildcard = wildcard;
  }

  /** Raw (still percent-encoded) value of a parameter. */
  rawParam(name: string): string | undefined {
    const index = this.names.indexOf(name);
    return index === -1 || index >= this.count ? undefined : this.#raw(index);
  }

  /**
   * Decoded parameter value (`%2F`, `%5C` and `%00` stay encoded, see `decodeCapture`).
   * Throws `URIError` on malformed percent-encoding.
   */
  param(name: string): string | undefined {
    const index = this.names.indexOf(name);
    return index === -1 || index >= this.count ? undefined : this.#decoded(index);
  }

  /** Decoded parameters. Throws `URIError` on malformed percent-encoding. */
  params(): Record<string, string> {
    const entry = this.#entry;
    if (entry?.params !== undefined) return { ...entry.params };
    const result: Record<string, string> = {};
    for (let i = 0; i < this.count; i += 1) {
      const name = this.names[i];
      if (name !== undefined) result[name] = this.#decoded(i);
    }
    // Only reached when decoding succeeded, so malformed paths keep throwing.
    if (entry !== undefined) entry.params = { ...result };
    return result;
  }

  #raw(index: number): string {
    return this.#path.slice(this.starts[index] ?? 0, this.ends[index] ?? 0);
  }

  #decoded(index: number): string {
    return decodeCapture(this.#raw(index));
  }

  #grow(minimum: number): void {
    const capacity = Math.max(minimum, this.starts.length * 2, 4);
    const starts = new Int32Array(capacity);
    const ends = new Int32Array(capacity);
    starts.set(this.starts);
    ends.set(this.ends);
    this.starts = starts;
    this.ends = ends;
    this.names.length = capacity;
  }
}

class RadixNode<T> {
  readonly segment: string;
  readonly children: StaticChild<T>[] = [];
  param: RadixNode<T> | null = null;
  paramName = '';
  wildcard: RadixNode<T> | null = null;
  wildcardName = '';
  value: T | undefined = undefined;
  hasValue = false;

  constructor(segment: string) {
    this.segment = segment;
  }

  /** Compares a path slice against stored segments without allocating. */
  findChild(path: string, start: number, end: number): RadixNode<T> | undefined {
    const length = end - start;
    for (let i = 0; i < this.children.length; i += 1) {
      const child = this.children[i];
      if (child === undefined || child.segment.length !== length) continue;
      let matches = true;
      for (let j = 0; j < length; j += 1) {
        if (child.segment.charCodeAt(j) !== path.charCodeAt(start + j)) {
          matches = false;
          break;
        }
      }
      if (matches) return child.node;
    }
    return undefined;
  }

  findChildBySegment(segment: string): RadixNode<T> | undefined {
    for (let i = 0; i < this.children.length; i += 1) {
      const child = this.children[i];
      if (child !== undefined && child.segment === segment) return child.node;
    }
    return undefined;
  }

  addChild(segment: string, node: RadixNode<T>): void {
    this.children.push({ segment, node });
  }
}

function splitPath(path: string): string[] {
  if (path === '/') return [];
  return path.slice(1).split('/');
}

function countSegments(path: string): number {
  const length = path.length;
  if (length <= 1) return 0;
  let count = 0;
  let position = 1;
  while (position < length) {
    const slash = path.indexOf('/', position);
    count += 1;
    if (slash === -1) break;
    position = slash + 1;
  }
  if (path.charCodeAt(length - 1) === 47 && length > 1) count += 1;
  return count;
}

function validatePath(path: string): void {
  if (path.length === 0 || path.charCodeAt(0) !== 47) {
    throw new Error(`Route path "${path}" must start with "/"`);
  }
  if (path.includes('?') || path.includes('#')) {
    throw new Error(`Route path "${path}" must not contain a query string or fragment`);
  }
}

/**
 * Segment radix tree with static > parameter > wildcard priority,
 * per-method trees, backtracking and an optional path cache.
 *
 * The cache uses second-chance (CLOCK) eviction over the insertion order of
 * `Map`: a hit only sets a flag, and eviction is amortized O(1), so a flood of
 * unique paths cannot degrade every lookup (the former LFU scan was O(n)). Any `insert`
 * invalidates the cache, because a new route can change earlier results.
 */
export class RadixRouter<T> {
  readonly #roots = new Map<HTTPMethod, RadixNode<T>>();
  readonly #caches = new Map<HTTPMethod, Map<string, CacheEntry<T>>>();
  readonly #cacheSize: number;
  readonly #stats: CacheStats = { hits: 0, misses: 0, evictions: 0 };
  #maxParams = 0;
  #size = 0;
  /** Reusable buffers for `match`; grow on demand like any `MatchState`. */
  readonly #scratch = new MatchState<T>(4);

  constructor(options: RadixRouterOptions = {}) {
    const cacheSize = options.cacheSize ?? 1024;
    if (!Number.isInteger(cacheSize) || cacheSize < 0) {
      throw new RangeError('cacheSize must be a non-negative integer');
    }
    this.#cacheSize = cacheSize;
  }

  get size(): number {
    return this.#size;
  }

  get cacheStats(): Readonly<CacheStats> {
    return this.#stats;
  }

  insert(method: HTTPMethod, path: string, value: T): this {
    validatePath(path);
    const segments = splitPath(path);

    // Every check of the pattern alone comes before the first node: a refused route leaves nothing in the tree.
    const names = new Set<string>();
    for (let i = 0; i < segments.length; i += 1) {
      const segment = segments[i] ?? '';
      const first = segment.charCodeAt(0);
      const name = segment.slice(1);
      if (first === 42) {
        if (i !== segments.length - 1) throw new Error(`Wildcard must be the last segment in route "${path}"`);
        if (name.length > 0 && !PARAM_NAME.test(name)) {
          throw new Error(`Invalid wildcard name "${name}" in route "${path}": reserved or malformed`);
        }
      } else if (first === 58) {
        if (!PARAM_NAME.test(name)) throw new Error(`Invalid parameter name "${name}" in route "${path}": reserved or malformed`);
        if (names.has(name)) throw new Error(`Duplicate parameter "${name}" in route "${path}"`);
        names.add(name);
      }
    }

    let node = this.#rootFor(method);

    for (const segment of segments) {
      const first = segment.charCodeAt(0);

      if (first === 58) {
        const name = segment.slice(1);
        if (node.param === null) {
          const child = new RadixNode<T>('');
          child.paramName = name;
          node.param = child;
        } else if (node.param.paramName !== name) {
          throw new Error(
            `Conflicting parameter "${name}" in route "${path}" (existing "${node.param.paramName}")`,
          );
        }
        node = node.param;
        continue;
      }

      if (first === 42) {
        const name = segment.slice(1) || '*';
        if (node.wildcard === null) {
          const child = new RadixNode<T>('');
          child.wildcardName = name;
          node.wildcard = child;
        } else if (node.wildcard.wildcardName !== name) {
          throw new Error(
            `Conflicting wildcard "${name}" in route "${path}" (existing "${node.wildcard.wildcardName}")`,
          );
        }
        node = node.wildcard;
        continue;
      }

      let child = node.findChildBySegment(segment);
      if (child === undefined) {
        child = new RadixNode<T>(segment);
        node.addChild(segment, child);
      }
      node = child;
    }

    if (node.hasValue) {
      throw new Error(`Duplicate route ${method} "${path}"`);
    }
    node.value = value;
    node.hasValue = true;
    this.#size += 1;
    this.#caches.clear();
    // One capture per segment at most.
    this.#maxParams = Math.max(this.#maxParams, segments.length);
    return this;
  }

  /**
   * Removes a route that `insert` stored under the same method and path (the
   * rollback of a registration that failed part way). Nodes stay in place
   * without a value, so later lookups miss them.
   */
  remove(method: HTTPMethod, path: string): this {
    let node = this.#roots.get(method);
    for (const segment of splitPath(path)) {
      if (node === undefined) break;
      const first = segment.charCodeAt(0);
      if (first === 58) node = node.param ?? undefined;
      else if (first === 42) node = node.wildcard ?? undefined;
      else node = node.findChildBySegment(segment);
    }
    if (node === undefined || !node.hasValue) return this;
    node.value = undefined;
    node.hasValue = false;
    this.#size -= 1;
    this.#caches.clear();
    return this;
  }

  match(method: HTTPMethod, path: string): RouteMatch<T> | null {
    // Matching is synchronous and never calls user code, so one scratch state
    // per router is safe to reuse; only the returned record is allocated.
    const state = this.#scratch;
    if (!this.matchInto(method, path, state)) return null;
    // The matcher only reports success after storing the route value.
    return { value: state.value as T, params: state.params() };
  }

  createState(): MatchState<T> {
    return new MatchState<T>(this.#maxParams);
  }

  matchInto(method: HTTPMethod, path: string, state: MatchState<T>): boolean {
    state.reset(path);

    const cacheable = this.#cacheSize > 0 && path.length <= MAX_CACHED_PATH;
    if (cacheable) {
      const cache = this.#caches.get(method);
      const cached = cache?.get(path);
      if (cache !== undefined && cached !== undefined) {
        this.#stats.hits += 1;
        cached.referenced = true;
        state.load(cached.names, cached.starts, cached.ends, cached.value, cached.wildcard);
        state.bind(cached);
        return true;
      }
    }

    const matched =
      this.#matchMethod(method, path, state) || (method === 'HEAD' && this.#matchMethod('GET', path, state));

    if (cacheable) {
      this.#stats.misses += 1;
      if (matched) this.#store(method, path, state);
    }
    return matched;
  }

  /**
   * Methods (in insertion order) with a route matching `path`, without the
   * HEAD → GET fallback and without touching the cache. Used for 405/OPTIONS.
   */
  allowedMethods(path: string): HTTPMethod[] {
    const allowed: HTTPMethod[] = [];
    const state = this.#scratch;
    for (const method of this.#roots.keys()) {
      state.reset(path);
      if (this.#matchMethod(method, path, state)) allowed.push(method);
    }
    return allowed;
  }

  #matchMethod(method: HTTPMethod, path: string, state: MatchState<T>): boolean {
    const root = this.#roots.get(method);
    if (root === undefined) return false;
    state.count = 0;
    return this.#match(root, path, countSegments(path), 0, 1, state);
  }

  #rootFor(method: HTTPMethod): RadixNode<T> {
    let root = this.#roots.get(method);
    if (root === undefined) {
      root = new RadixNode<T>('');
      this.#roots.set(method, root);
    }
    return root;
  }

  #match(
    node: RadixNode<T>,
    path: string,
    segmentCount: number,
    segmentIndex: number,
    position: number,
    state: MatchState<T>,
  ): boolean {
    if (segmentIndex === segmentCount) {
      if (node.hasValue) {
        state.value = node.value;
        return true;
      }
      // `/files/*` also matches `/files`, with an empty capture.
      const wildcard = node.wildcard;
      if (wildcard === null || !wildcard.hasValue) return false;
      state.record(wildcard.wildcardName, path.length, path.length);
      state.wildcard = true;
      state.value = wildcard.value;
      return true;
    }

    const slash = path.indexOf('/', position);
    const end = slash === -1 ? path.length : slash;
    const nextPosition = slash === -1 ? path.length : slash + 1;
    const length = end - position;

    if (length > 0) {
      const child = node.findChild(path, position, end);
      if (child !== undefined && this.#match(child, path, segmentCount, segmentIndex + 1, nextPosition, state)) {
        return true;
      }
    } else {
      const child = node.findChildBySegment('');
      if (child !== undefined && this.#match(child, path, segmentCount, segmentIndex + 1, nextPosition, state)) {
        return true;
      }
    }

    if (length > 0 && node.param !== null) {
      const saved = state.count;
      state.record(node.param.paramName, position, end);
      if (this.#match(node.param, path, segmentCount, segmentIndex + 1, nextPosition, state)) {
        return true;
      }
      state.count = saved;
    }

    if (node.wildcard !== null && node.wildcard.hasValue) {
      state.record(node.wildcard.wildcardName, position, path.length);
      state.wildcard = true;
      state.value = node.wildcard.value;
      return true;
    }

    return false;
  }

  #store(method: HTTPMethod, path: string, state: MatchState<T>): void {
    let cache = this.#caches.get(method);
    if (cache === undefined) {
      cache = new Map<string, CacheEntry<T>>();
      this.#caches.set(method, cache);
    }
    if (cache.size >= this.#cacheSize) this.#evict(cache);

    const count = state.count;
    const entry: CacheEntry<T> = {
      names: state.names.slice(0, count),
      starts: state.starts.slice(0, count),
      ends: state.ends.slice(0, count),
      value: state.value,
      wildcard: state.wildcard,
      params: undefined,
      referenced: false,
    };
    cache.set(path, entry);
    state.bind(entry);
  }

  #evict(cache: Map<string, CacheEntry<T>>): void {
    // Oldest first; referenced entries get a second chance at the tail. Every
    // requeue consumes a flag that only a hit can set, so this is amortized O(1).
    for (const [key, entry] of cache) {
      cache.delete(key);
      if (entry.referenced) {
        entry.referenced = false;
        cache.set(key, entry);
        continue;
      }
      this.#stats.evictions += 1;
      return;
    }
  }
}
