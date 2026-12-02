/**
 * Distributed `RateLimitStore`s for Cloudflare Workers. Everything is
 * duck-typed: no import of `cloudflare:workers` and no dependency on
 * `@cloudflare/workers-types`.
 */
import { resolveBinding } from './bindings.js';
import type { BindingSource } from './bindings.js';
import type { RateLimitEntry, RateLimitStore, RateLimitStoreContext } from './rate-limit.js';

export type { BindingSource } from './bindings.js';

/** The Workers Rate Limiting binding (`[[ratelimits]]` / `unsafe.bindings` type `ratelimit`). */
export interface RateLimitBindingLike {
  limit(options: { key: string }): Promise<{ success: boolean }>;
}

export interface CloudflareRateLimitStoreOptions {
  binding: BindingSource<RateLimitBindingLike>;
  /** Clock in epoch ms. Default `Date.now`. */
  now?: () => number;
}

/**
 * Store over the Cloudflare Rate Limiting binding. The binding owns the limit
 * and period (set them in the wrangler config to match `limit`/`windowMs`);
 * it is per Cloudflare location and eventually consistent, so prefer
 * `DurableObjectRateLimitStore` for exact counts. It reports `limited`
 * instead of a count, `resetAt` is an upper bound (`now + windowMs`) and
 * `get` always returns `undefined` (the binding has no read API).
 */
export class CloudflareRateLimitStore implements RateLimitStore {
  readonly #binding: BindingSource<RateLimitBindingLike>;
  readonly #now: () => number;

  constructor(options: CloudflareRateLimitStoreOptions) {
    this.#binding = options.binding;
    this.#now = options.now ?? Date.now;
  }

  now(): number {
    return this.#now();
  }

  get(): undefined {
    return undefined;
  }

  async increment(key: string, windowMs: number, context?: RateLimitStoreContext): Promise<RateLimitEntry> {
    const binding = resolveBinding(this.#binding, context, 'CloudflareRateLimitStore');
    const { success } = await binding.limit({ key });
    return { count: 0, resetAt: this.#now() + windowMs, limited: !success };
  }
}

/** The subset of `DurableObjectStorage` the counter uses (KV API; works on SQLite-backed objects too). */
export interface DurableObjectStorageLike {
  get<T>(key: string): Promise<T | undefined>;
  put<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<boolean>;
  list<T>(options?: { prefix?: string }): Promise<Map<string, T>>;
  getAlarm(): Promise<number | null>;
  setAlarm(scheduledTime: number): Promise<void>;
}

export interface DurableObjectStateLike {
  readonly storage: DurableObjectStorageLike;
}

export interface RateLimitDurableObjectOptions {
  /** Clock in epoch ms (tests). Default `Date.now`. */
  now?: () => number;
  /** How often the alarm sweeps expired counters. Default 3 600 000 ms (1 h). */
  cleanupIntervalMs?: number;
}

const PREFIX = 'rl:';
const ORIGIN = 'https://rate-limit';

function isCounterRequest(value: unknown): value is { key: string; windowMs?: number } {
  if (typeof value !== 'object' || value === null) return false;
  const { key, windowMs } = value as Record<string, unknown>;
  return typeof key === 'string' && key !== '' && (windowMs === undefined || (typeof windowMs === 'number' && windowMs > 0));
}

/**
 * Durable Object class holding fixed-window counters. Export it from your
 * Worker and bind it (`durable_objects.bindings` + a migration):
 *
 * ```ts
 * export { RateLimitDurableObject } from '@tupik/middleware';
 * ```
 *
 * Read-modify-write happens inside the object and is chained per object, so
 * concurrent requests never interleave between `get` and `put` (atomic per
 * key, independent of the runtime's input gates). An alarm sweeps expired
 * counters.
 */
export class RateLimitDurableObject {
  readonly #storage: DurableObjectStorageLike;
  readonly #now: () => number;
  readonly #cleanupIntervalMs: number;
  #alarmArmed = false;
  #queue: Promise<unknown> = Promise.resolve();

  constructor(state: DurableObjectStateLike, _env?: unknown, options: RateLimitDurableObjectOptions = {}) {
    this.#storage = state.storage;
    this.#now = options.now ?? Date.now;
    this.#cleanupIntervalMs = options.cleanupIntervalMs ?? 3_600_000;
  }

  async fetch(request: Request): Promise<Response> {
    const op = new URL(request.url).pathname;
    if (op !== '/increment' && op !== '/get') return new Response('Not found', { status: 404 });
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      body = undefined;
    }
    if (!isCounterRequest(body) || (op === '/increment' && body.windowMs === undefined)) {
      return new Response('Bad request', { status: 400 });
    }
    const { key, windowMs = 0 } = body;
    const entry = await this.#serial(() => (op === '/get' ? this.#read(key) : this.#increment(key, windowMs)));
    return Response.json(entry ?? null);
  }

  /** Deletes expired counters; re-arms only while counters remain. */
  async alarm(): Promise<void> {
    const now = this.#now();
    await this.#serial(() => this.#sweep(now));
  }

  async #sweep(now: number): Promise<void> {
    const entries = await this.#storage.list<RateLimitEntry>({ prefix: PREFIX });
    let remaining = 0;
    for (const [key, entry] of entries) {
      if (entry.resetAt <= now) await this.#storage.delete(key);
      else remaining += 1;
    }
    this.#alarmArmed = remaining > 0;
    if (this.#alarmArmed) await this.#storage.setAlarm(now + this.#cleanupIntervalMs);
  }

  /** Runs `task` after every previously queued one (failures do not block the queue). */
  #serial<T>(task: () => Promise<T>): Promise<T> {
    const run = this.#queue.then(task, task);
    this.#queue = run.catch(() => undefined);
    return run;
  }

  async #read(key: string): Promise<RateLimitEntry | undefined> {
    const entry = await this.#storage.get<RateLimitEntry>(PREFIX + key);
    return entry === undefined || entry.resetAt <= this.#now() ? undefined : entry;
  }

  async #increment(key: string, windowMs: number): Promise<RateLimitEntry> {
    const now = this.#now();
    let entry = await this.#storage.get<RateLimitEntry>(PREFIX + key);
    if (entry === undefined || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      await this.#armAlarm(now);
    }
    entry = { count: entry.count + 1, resetAt: entry.resetAt };
    await this.#storage.put(PREFIX + key, entry);
    return entry;
  }

  async #armAlarm(now: number): Promise<void> {
    if (this.#alarmArmed) return;
    this.#alarmArmed = true;
    if ((await this.#storage.getAlarm()) === null) await this.#storage.setAlarm(now + this.#cleanupIntervalMs);
  }
}

/** The subset of `DurableObjectNamespace` the store uses. */
export interface DurableObjectNamespaceLike<TId = unknown> {
  idFromName(name: string): TId;
  get(id: TId): { fetch(request: Request): Promise<Response> };
}

export interface DurableObjectRateLimitStoreOptions<TId = unknown> {
  /** Namespace bound to `RateLimitDurableObject`, or a function reading it from `env`. */
  namespace: BindingSource<DurableObjectNamespaceLike<TId>>;
  /**
   * Spread keys over a fixed number of objects by hashing the key (FNV-1a).
   * Default: one object per key. Shards bound how many objects random keys
   * can create, at the cost of sharing each object's throughput.
   */
  shards?: number;
  /** Clock in epoch ms used for `ratelimit-reset`. Default `Date.now`. */
  now?: () => number;
}

/** FNV-1a 32-bit: stable, cheap, good spread for shard selection (not a security hash). */
function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Exact, globally shared counters through `RateLimitDurableObject`. */
export class DurableObjectRateLimitStore<TId = unknown> implements RateLimitStore {
  readonly #namespace: BindingSource<DurableObjectNamespaceLike<TId>>;
  readonly #shards: number | undefined;
  readonly #now: () => number;

  constructor(options: DurableObjectRateLimitStoreOptions<TId>) {
    const { shards } = options;
    if (shards !== undefined && (!Number.isInteger(shards) || shards < 1)) {
      throw new TypeError('DurableObjectRateLimitStore: shards must be an integer >= 1');
    }
    this.#namespace = options.namespace;
    this.#shards = shards;
    this.#now = options.now ?? Date.now;
  }

  now(): number {
    return this.#now();
  }

  async get(key: string, context?: RateLimitStoreContext): Promise<RateLimitEntry | undefined> {
    const entry = await this.#call('/get', { key }, context);
    return entry ?? undefined;
  }

  async increment(key: string, windowMs: number, context?: RateLimitStoreContext): Promise<RateLimitEntry> {
    const entry = await this.#call('/increment', { key, windowMs }, context);
    if (entry === null) throw new Error('DurableObjectRateLimitStore: empty response from the object');
    return entry;
  }

  async #call(op: string, body: { key: string; windowMs?: number }, context?: RateLimitStoreContext): Promise<RateLimitEntry | null> {
    const namespace = resolveBinding(this.#namespace, context, 'DurableObjectRateLimitStore');
    const name = this.#shards === undefined ? 'rate-limit:key:' + body.key : 'rate-limit:shard:' + (fnv1a(body.key) % this.#shards);
    const stub = namespace.get(namespace.idFromName(name));
    const response = await stub.fetch(new Request(ORIGIN + op, { method: 'POST', body: JSON.stringify(body) }));
    if (!response.ok) throw new Error(`DurableObjectRateLimitStore: object answered ${response.status}`);
    // The object only ever answers `RateLimitEntry | null` (see `RateLimitDurableObject.fetch`).
    return (await response.json()) as RateLimitEntry | null;
  }
}
