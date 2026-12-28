import type { PatternParams } from './href.js';
import { compareRoutes } from './routes.js';
import type { PageRoute, RouteAffix } from './routes.js';

/** A `URLSearchParams` without the methods that change it: change the address with `navigate` instead. */
export type ReadonlySearchParams = Omit<URLSearchParams, 'append' | 'delete' | 'set' | 'sort'>;

/** An address inside the site, split into its parts. */
export interface RouteLocation {
  /** The path as the browser holds it, percent-encoded. */
  readonly pathname: string;
  /** The decoded query. A repeated key has its first value here: read the others with `searchParams.getAll`. */
  readonly query: Readonly<Record<string, string>>;
  readonly searchParams: ReadonlySearchParams;
  /** The fragment as in `location.hash`: with the `#`, percent-encoded, or `''`. */
  readonly hash: string;
  /** Path, query and fragment. */
  readonly url: string;
}

/** A path that matched a pattern. */
export interface PathMatch<Pattern extends string = string> {
  readonly pattern: Pattern;
  readonly params: PatternParams<Pattern>;
}

/** The route `matchRoutes` picked. */
export interface RoutesMatch<Route> extends PathMatch {
  readonly route: Route;
}

type Segment =
  | { readonly kind: 'static'; readonly text: string; readonly encoded: string }
  | { readonly kind: 'param'; readonly affix: RouteAffix }
  | { readonly kind: 'wildcard'; readonly name: string };

export interface CompiledPattern {
  readonly pattern: string;
  readonly segments: readonly Segment[];
  /** The same route as the server sorts it. */
  readonly page: PageRoute;
}

export interface CompiledRoute<Route> extends CompiledPattern {
  readonly route: Route;
}

/** The parameters of a pattern as `fill` reads them: a `:` or `*` before anything but a name is text. */
const PARAMETER = /:([A-Za-z_$][\w$]*)/g;
const WILDCARD = /^\*([A-Za-z_$][\w$]*)$/;
/** An encoded `/` or `\`: inside one segment it would split the value into a path. */
const SEPARATOR = /%2f|%5c|\\/i;
const ENCODED_SEPARATOR = /%(?:2f|5c|00)/gi;

function compileSegment(text: string, last: boolean, refuse: (why: string) => never): Segment {
  if (text === '') return refuse('has an empty segment');
  if (text === '.' || text === '..') return refuse(`has a "${text}" segment`);
  if (text.includes('*')) {
    const name = WILDCARD.exec(text)?.[1];
    if (name === undefined) return refuse('has a wildcard that is not a whole segment with a name, such as *path');
    if (!last) return refuse('has a wildcard before the last segment');
    return { kind: 'wildcard', name };
  }
  const [parameter, second] = text.matchAll(PARAMETER);
  if (second !== undefined) return refuse('has two parameters in one segment');
  if (parameter !== undefined) {
    const affix = { name: parameter[1] ?? '', prefix: text.slice(0, parameter.index), suffix: text.slice(parameter.index + parameter[0].length) };
    return { kind: 'param', affix };
  }
  try {
    // An escape already written in the pattern stays one.
    return { kind: 'static', text, encoded: encodeURI(text).replace(/%25(?=[0-9a-f]{2})/gi, '%') };
  } catch {
    return refuse('is not well-formed text');
  }
}

/** Reads a pattern once. Throws a `TypeError` that names it when it is not one the file routes can produce. */
export function compilePattern(pattern: string): CompiledPattern {
  const refuse = (why: string): never => {
    throw new TypeError(`pages: route pattern ${JSON.stringify(pattern)} ${why}`);
  };
  if (typeof pattern !== 'string' || !pattern.startsWith('/')) return refuse('must start with "/"');
  if (/[?#\\]/.test(pattern)) return refuse('must be a path, without "?", "#" or a backslash');
  const parts = splitPath(pattern);
  const segments = parts.map((part, index) => compileSegment(part, index === parts.length - 1, refuse));
  const names = new Set<string>();
  const affixes: RouteAffix[] = [];
  for (const segment of segments) {
    if (segment.kind === 'static') continue;
    const name = segment.kind === 'param' ? segment.affix.name : segment.name;
    // Assigning `__proto__` would call the prototype setter and lose the value.
    if (name === '__proto__') refuse('uses the reserved name "__proto__"');
    if (names.has(name)) refuse(`uses the parameter "${name}" twice`);
    names.add(name);
    if (segment.kind === 'param') affixes.push(segment.affix);
  }
  return { pattern, segments, page: { file: pattern, pattern, urlPattern: pattern, affixes } };
}

/** The segments of a path; one slash at the end does not count, and `/` has none. */
function splitPath(path: string): string[] {
  const inner = path.slice(1, path.length > 1 && path.endsWith('/') ? -1 : undefined);
  return inner === '' && path.length <= 1 ? [] : inner.split('/');
}

/** The segments of an address, or `undefined` for text that is not one the server would answer. */
function readPath(pathname: string): string[] | undefined {
  if (typeof pathname !== 'string' || !pathname.startsWith('/') || /[?#]/.test(pathname)) return undefined;
  const segments = splitPath(pathname);
  for (const segment of segments) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(segment);
    } catch {
      return undefined;
    }
    if (decoded === '' || decoded === '.' || decoded === '..') return undefined;
  }
  return segments;
}

/** Decodes a captured segment as the server does: `%2F`, `%5C` and `%00` stay encoded. */
function decodeCapture(raw: string): string {
  return decodeURIComponent(raw.replace(ENCODED_SEPARATOR, (found) => '%25' + found.slice(1).toUpperCase()));
}

function captureParam(raw: string, { prefix, suffix }: RouteAffix): string | undefined {
  if (SEPARATOR.test(raw)) return undefined;
  const text = decodeCapture(raw);
  if (text.length <= prefix.length + suffix.length || !text.startsWith(prefix) || !text.endsWith(suffix)) return undefined;
  const value = text.slice(prefix.length, text.length - suffix.length);
  return value === '.' || value === '..' ? undefined : value;
}

function matchSegments(segments: readonly Segment[], path: readonly string[]): Record<string, string> | undefined {
  const params: Record<string, string> = {};
  for (const [index, segment] of segments.entries()) {
    if (segment.kind === 'wildcard') {
      const rest = path.slice(index);
      if (rest.some((raw) => raw.includes('\\'))) return undefined;
      params[segment.name] = rest.map(decodeCapture).join('/');
      return params;
    }
    const raw = path[index];
    if (raw === undefined) return undefined;
    if (segment.kind === 'static') {
      if (raw !== segment.text && raw !== segment.encoded) return undefined;
      continue;
    }
    const value = captureParam(raw, segment.affix);
    if (value === undefined) return undefined;
    params[segment.affix.name] = value;
  }
  return path.length === segments.length ? params : undefined;
}

const RANK = { static: 0, param: 1, wildcard: 2 } as const;

/** The order of the server: at the first segment that differs in kind, static, parameter, wildcard; then the affixes. */
function compareCompiled(a: CompiledPattern, b: CompiledPattern): number {
  const length = Math.max(a.segments.length, b.segments.length);
  for (let i = 0; i < length; i += 1) {
    // A pattern that ends before a wildcard wins over it: `/docs` over `/docs/*path`.
    const difference = RANK[a.segments[i]?.kind ?? 'static'] - RANK[b.segments[i]?.kind ?? 'static'];
    if (difference !== 0) return difference;
  }
  return compareRoutes(a.page, b.page);
}

/** Two patterns with the same shape serve the same addresses, whatever their parameters are called. */
function shapeOf({ segments }: CompiledPattern): string {
  return segments
    .map((segment) => {
      if (segment.kind === 'static') return segment.encoded;
      return segment.kind === 'wildcard' ? '*' : `${segment.affix.prefix}:${segment.affix.suffix}`;
    })
    .join('/');
}

/** Reads and sorts a route list. Throws a `TypeError` for an invalid pattern and for two that serve the same addresses. */
export function compileRoutes<Route extends { readonly pattern: string }>(routes: readonly Route[]): CompiledRoute<Route>[] {
  const seen = new Map<string, string>();
  const compiled = routes.map((route) => {
    const entry = { ...compilePattern(route.pattern), route };
    const shape = shapeOf(entry);
    const other = seen.get(shape);
    if (other !== undefined) throw new TypeError(`pages: routes "${other}" and "${route.pattern}" serve the same addresses`);
    seen.set(shape, route.pattern);
    return entry;
  });
  return compiled.sort(compareCompiled);
}

export function matchCompiled<Route>(routes: readonly CompiledRoute<Route>[], pathname: string): RoutesMatch<Route> | undefined {
  const path = readPath(pathname);
  if (path === undefined) return undefined;
  for (const { route, pattern, segments } of routes) {
    const params = matchSegments(segments, path);
    if (params !== undefined) return { route, pattern, params };
  }
  return undefined;
}

/**
 * Matches one path against one pattern, the inverse of `href`: `matchPath('/posts/:slug', '/posts/ol%C3%A1')` has
 * `params.slug === 'olá'`. Pure: it needs no DOM.
 *
 * The path has no query or fragment (a text with a `?` or `#` never matches), and one slash at its end is ignored. A
 * wildcard also matches nothing at all, as `''`. A path with a malformed `%` escape, an empty segment, or a `.` or
 * `..` segment does not match, and neither does an encoded slash or backslash in a parameter; in a wildcard those stay
 * encoded, as on the server. Throws a `TypeError` for an invalid pattern.
 */
export function matchPath<const Pattern extends string>(pattern: Pattern, pathname: string): PathMatch<Pattern> | undefined {
  const { segments } = compilePattern(pattern);
  const path = readPath(pathname);
  const params = path === undefined ? undefined : matchSegments(segments, path);
  // The keys are the names compiled out of `pattern`, which is what PatternParams reads from its type.
  return params === undefined ? undefined : { pattern, params: params as PatternParams<Pattern> };
}

/**
 * Picks the route of a path whatever the order of the list, by the priorities of the server: static text, then a
 * parameter, then a wildcard, segment by segment; between parameters, the longest suffix, then the longest prefix.
 * Pure: it needs no DOM. Throws a `TypeError` for an invalid pattern and for two that serve the same addresses.
 */
export function matchRoutes<Route extends { readonly pattern: string }>(routes: readonly Route[], pathname: string): RoutesMatch<Route> | undefined {
  return matchCompiled(compileRoutes(routes), pathname);
}

export function locationOf(pathname: string, search: string, hash: string): RouteLocation {
  const searchParams = new URLSearchParams(search);
  // No prototype, as the query of the server: a key such as `constructor` is only there when the address has it.
  const query = Object.create(null) as Record<string, string>;
  for (const [key, value] of searchParams) query[key] ??= value;
  return { pathname, query, searchParams, hash, url: pathname + search + hash };
}

/** Only the path matters; `.invalid` never resolves. */
const ORIGIN = 'http://tupik.invalid';

/** `undefined` for anything that is not a path of this site. */
export function readRouteUrl(to: string): RouteLocation | undefined {
  // The URL parser drops tabs and line breaks and reads `\` as `/`, so `/<tab>/host` and `/\host` are other sites.
  // eslint-disable-next-line no-control-regex
  if (typeof to !== 'string' || !/^\/(?![/\\])/.test(to) || /[\u0000-\u001f\u007f]/.test(to)) return undefined;
  const { pathname, search, hash } = new URL(to, ORIGIN);
  // `/.//host` is resolved to `//host`, which the history would read as another site.
  return pathname.startsWith('//') ? undefined : locationOf(pathname, search, hash);
}

/**
 * Splits an address inside the site: `parseRouteUrl('/posts/olá?page=2#top')` has the encoded `pathname`, the decoded
 * `query` and the `hash`. Pure: it needs no DOM. Throws a `TypeError` for anything but a path that starts with a
 * single `/`: a full URL, `//host`, another scheme, a relative path or a control character.
 */
export function parseRouteUrl(to: string): RouteLocation {
  const location = readRouteUrl(to);
  if (location === undefined) {
    throw new TypeError(`pages: ${JSON.stringify(to)} is not an address of this site; use a path that starts with a single "/"`);
  }
  return location;
}
