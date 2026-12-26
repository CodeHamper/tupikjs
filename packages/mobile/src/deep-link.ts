import type { PathParams } from '@tupik/client';
import { reportError, safely } from './report.js';

/** A route a link may open. */
export interface LinkRoute<TPath extends string = string> {
  /** Path with `:name` params, one per segment: `/orders/:id`. */
  readonly path: TPath;
  /** What each param may be, matched from start to end. Default: 1 to 128 letters, digits, `_` and `-`. */
  readonly params?: Readonly<Record<string, RegExp>>;
  /** Query parameters the app reads. The others are dropped. */
  readonly query?: readonly string[];
}

export type LinkRoutes = Readonly<Record<string, string | LinkRoute>>;

type PathOf<TRoute> = TRoute extends string ? TRoute : TRoute extends { readonly path: infer TPath extends string } ? TPath : never;
type ParamsOf<TRoute> = unknown extends PathParams<PathOf<TRoute>> ? Readonly<Record<never, string>> : Readonly<PathParams<PathOf<TRoute>>>;
type QueryOf<TRoute> = TRoute extends { readonly query: readonly (infer TName extends string)[] } ? Readonly<Partial<Record<TName, string>>> : Readonly<Record<never, string>>;

/** A link that matched the route `name`, with its params typed from the path. */
export type Link<TRoutes extends LinkRoutes> = {
  [TName in keyof TRoutes & string]: { readonly name: TName; readonly params: ParamsOf<TRoutes[TName]>; readonly query: QueryOf<TRoutes[TName]> };
}[keyof TRoutes & string];

/** `malformed`: not a clean URL. `prefix`: not a prefix of this app. `route`: no route on the list. `param`: a refused param. */
export type LinkRefusal = 'malformed' | 'prefix' | 'route' | 'param';

export type LinkResult<TRoutes extends LinkRoutes> =
  | { readonly ok: true; readonly link: Link<TRoutes> }
  | { readonly ok: false; readonly reason: LinkRefusal };

/** One function per route: each one opens a screen or calls a typed procedure. */
export type LinkHandlers<TRoutes extends LinkRoutes, TResult> = {
  readonly [TName in keyof TRoutes & string]: (link: Extract<Link<TRoutes>, { readonly name: TName }>) => TResult;
};

/** The part of `Linking` of React Native that is used. */
export interface LinkingLike {
  getInitialURL(): Promise<string | null | undefined>;
  addEventListener(type: 'url', listener: (event: { url: string }) => void): { remove(): void };
}

export interface DeepLinks<TRoutes extends LinkRoutes> {
  /** Checks a URL against the prefixes and the routes. Never throws. */
  parse(url: string): LinkResult<TRoutes>;
  /** Parses `url` and calls the handler of its route; `undefined` when the link is refused. */
  dispatch<TResult>(url: string, handlers: LinkHandlers<TRoutes, TResult>): TResult | undefined;
  /**
   * Delivers the link that opened the app and those that arrive while it runs. Returns the function that stops it.
   * The first link is delivered once, even when the component that listens mounts again.
   */
  listen(linking: LinkingLike, onLink: (link: Link<TRoutes>) => void, onRefused?: (reason: LinkRefusal) => void): () => void;
}

export interface DeepLinkOptions<TRoutes extends LinkRoutes> {
  /** Every start of URL the app answers to: `acme://`, `https://app.acme.com`. `http://` is refused. */
  prefixes: readonly string[];
  /** The allow-list. A link to any other path is refused. */
  routes: TRoutes;
}

const MAX_URL_LENGTH = 2048;
const MAX_QUERY_LENGTH = 512;
const PREFIX = /^([a-z][a-z0-9+.-]*):\/\/([^/?#\\@\s]*)((?:\/[^/?#\\\s]+)*)\/*$/i;
/** Schemes that are code or local content, or that anyone on the network can change. */
const REFUSED_SCHEMES: ReadonlySet<string> = new Set(['http', 'javascript', 'data', 'file', 'content', 'blob', 'about']);
const DEFAULT_PARAM = /^[A-Za-z0-9_-]{1,128}$/;
const UNCLEAN = /[\u0000- \u007f\\]/;

interface CompiledRoute {
  readonly name: string;
  readonly segments: readonly (string | { readonly param: string; readonly pattern: RegExp })[];
  readonly query: readonly string[];
}

function compilePrefix(prefix: string): string {
  const match = PREFIX.exec(prefix);
  const [, scheme = '', host = '', path = ''] = match ?? [];
  if (match === null || REFUSED_SCHEMES.has(scheme.toLowerCase()) || (scheme.toLowerCase() === 'https' && host === '')) {
    throw new TypeError(`Invalid deep link prefix ${JSON.stringify(prefix)}: use a scheme of the app (acme://) or an https origin`);
  }
  return `${scheme}://${host}${path}`.toLowerCase();
}

function compileRoute(name: string, route: string | LinkRoute): CompiledRoute {
  const { path, params = {}, query = [] }: LinkRoute = typeof route === 'string' ? { path: route } : route;
  if (!path.startsWith('/')) throw new TypeError(`The path of the link route ${name} must start with "/"`);
  const segments = path.split('/').filter((segment) => segment !== '').map((segment) => {
    if (segment.startsWith('*')) throw new TypeError(`The link route ${name} has a wildcard: list each path instead`);
    if (!segment.startsWith(':')) return segment;
    const param = segment.slice(1);
    const custom = Object.hasOwn(params, param) ? params[param] : undefined;
    // Anchored, and without the flags that make a RegExp remember its last match.
    const pattern = custom === undefined ? DEFAULT_PARAM : new RegExp(`^(?:${custom.source})$`, custom.flags.replace(/[gym]/g, ''));
    return { param, pattern };
  });
  return { name, segments, query };
}

function decode(value: string): string | undefined {
  try { return decodeURIComponent(value); } catch { return undefined; }
}

/** The names of `allowed`, first value each. Names and values that do not decode or are too long are dropped. */
function readQuery(search: string, allowed: readonly string[]): Record<string, string> {
  const query: Record<string, string> = {};
  for (const pair of search.split('&')) {
    const equals = pair.indexOf('=');
    const name = decode(equals === -1 ? pair : pair.slice(0, equals));
    const value = decode((equals === -1 ? '' : pair.slice(equals + 1)).replace(/\+/g, ' '));
    if (name === undefined || value === undefined || value.length > MAX_QUERY_LENGTH) continue;
    if (allowed.includes(name) && !Object.hasOwn(query, name)) query[name] = value;
  }
  return query;
}

/** `undefined`: another route. `null`: this route, with a param its pattern refuses. */
function matchRoute(route: CompiledRoute, parts: readonly string[]): Record<string, string> | null | undefined {
  if (route.segments.length !== parts.length) return undefined;
  const params: Record<string, string> = {};
  let refused = false;
  for (const [index, segment] of route.segments.entries()) {
    const part = parts[index] as string;
    if (typeof segment === 'string') {
      if (segment !== part) return undefined;
    } else if (part !== '.' && part !== '..' && segment.pattern.test(part)) params[segment.param] = part;
    else refused = true;
  }
  return refused ? null : params;
}

/**
 * The deep links of an app, as an allow-list. Any app or page can open a link, so a link is input from a stranger: it
 * only reaches a route on the list, with params that match their pattern. A handler that changes data must ask the
 * user first.
 */
export function createDeepLinks<const TRoutes extends LinkRoutes>(options: DeepLinkOptions<TRoutes>): DeepLinks<TRoutes> {
  const prefixes = options.prefixes.map(compilePrefix);
  const routes = Object.entries(options.routes).map(([name, route]) => compileRoute(name, route));
  let initialDelivered = false;

  const parse = (url: string): LinkResult<TRoutes> => {
    if (typeof url !== 'string' || url.length > MAX_URL_LENGTH || UNCLEAN.test(url)) return { ok: false, reason: 'malformed' };
    const lower = url.toLowerCase();
    // After `https://app.acme.com` comes the path, never the rest of a longer host.
    const prefix = prefixes.find((entry) => lower.startsWith(entry) && (entry.endsWith('://') || /^(?:$|[/?#])/.test(url.slice(entry.length))));
    if (prefix === undefined) return { ok: false, reason: 'prefix' };
    const [beforeHash = ''] = url.slice(prefix.length).split('#', 1);
    const mark = beforeHash.indexOf('?');
    const path = mark === -1 ? beforeHash : beforeHash.slice(0, mark);
    const parts: string[] = [];
    // Split before decoding: an encoded slash stays inside its segment, where the pattern refuses it.
    for (const segment of path.split('/').filter((entry) => entry !== '')) {
      const part = decode(segment);
      if (part === undefined) return { ok: false, reason: 'malformed' };
      parts.push(part);
    }
    let refused = false;
    for (const route of routes) {
      const params = matchRoute(route, parts);
      if (params === null) refused = true;
      if (params === null || params === undefined) continue;
      const query = mark === -1 ? {} : readQuery(beforeHash.slice(mark + 1), route.query);
      // The name, params and query were just checked against the route they are typed from.
      return { ok: true, link: { name: route.name, params, query } as Link<TRoutes> };
    }
    return { ok: false, reason: refused ? 'param' : 'route' };
  };

  return {
    parse,
    dispatch(url, handlers) {
      const result = parse(url);
      if (!result.ok) return undefined;
      const { link } = result;
      // `link.name` picks the handler that takes this very link; TypeScript cannot relate the two unions.
      return (handlers[link.name] as (value: Link<TRoutes>) => ReturnType<(typeof handlers)[typeof link.name]>)(link);
    },
    listen(linking, onLink, onRefused) {
      let active = true;
      const deliver = (url: string): void => {
        const result = parse(url);
        safely(() => (result.ok ? onLink(result.link) : onRefused?.(result.reason)));
      };
      const subscription = linking.addEventListener('url', ({ url }) => {
        if (active) deliver(url);
      });
      if (!initialDelivered) {
        linking.getInitialURL().then((url) => {
          if (!active || initialDelivered) return;
          initialDelivered = true;
          if (typeof url === 'string') deliver(url);
        }).catch(reportError);
      }
      return () => {
        active = false;
        subscription.remove();
      };
    },
  };
}
