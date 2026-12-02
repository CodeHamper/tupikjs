import { getRouteMeta } from '@tupik/core';
import type { MiddlewareHandler, RouteMeta, TupikContext } from '@tupik/core';
import { inBackground } from './background.js';

/** Structural subset of the Workers Cache API (`caches.default`, `await caches.open(name)`). */
export interface EdgeCacheStore {
  match(request: Request): Promise<Response | undefined>;
  put(request: Request, response: Response): Promise<void>;
}

/** Why a request was not served from or stored in the cache (the `x-tupik-cache` value when `header` is on). */
export type EdgeCacheStatus = 'HIT' | 'MISS' | 'BYPASS';

export interface EdgeCacheOptions<TDeps extends Record<string, unknown> = Record<string, unknown>> {
  /** Seconds a stored response stays fresh at the edge. Required, more than 0. */
  readonly maxAge: number;
  /** The cache. Default: `caches.default` when the runtime has it (Workers); elsewhere the middleware does nothing. */
  readonly cache?: EdgeCacheStore;
  /** Cache key URL. Default: the request URL (path and query as sent). */
  readonly key?: (ctx: TupikContext<TDeps, Record<string, unknown>>) => string;
  /** Adds `x-tupik-cache: HIT | MISS | BYPASS` to responses, to check the behavior. Default false. */
  readonly header?: boolean;
}

const STATUS_HEADER = 'x-tupik-cache';
/** The `cache-control` the app sent, kept on the stored copy so a hit answers with it. */
const ORIGIN_CACHE_CONTROL = 'x-tupik-origin-cache-control';
const UNCACHEABLE_DIRECTIVE = /(?:^|,)\s*(?:private|no-store|no-cache)\s*(?:,|=|$)/i;
const PERSONAL_CLASSES = new Set(['pii', 'health', 'secret']);

function defaultCache(): EdgeCacheStore | undefined {
  return (globalThis as { caches?: { default?: EdgeCacheStore } }).caches?.default;
}

/** Whether any declared response field of the route carries a personal, health or secret class. */
function returnsPersonalData(meta: RouteMeta): boolean {
  for (const classes of Object.values(meta.dataClasses.response ?? {})) {
    for (const [dataClass, paths] of Object.entries(classes)) {
      if (PERSONAL_CLASSES.has(dataClass) && (paths as readonly string[]).length > 0) return true;
    }
  }
  return false;
}

/**
 * Only anonymous reads of public routes that return no personal data: the route's `access` is `'public'` with no
 * authentication at all (an `optional` one could answer per user), its response schema carries no `pii`, `health`
 * or `secret` field, and the request has no `authorization` or `cookie`.
 */
function eligible(ctx: { readonly req: Request }, meta: RouteMeta | undefined): boolean {
  if (ctx.req.method.toUpperCase() !== 'GET') return false;
  if (meta === undefined || meta.access !== 'public' || meta.auth !== 'none') return false;
  if (returnsPersonalData(meta)) return false;
  const headers = ctx.req.headers;
  return !headers.has('authorization') && !headers.has('cookie');
}

/** A response a shared cache may keep: a 200 without cookies, `private`/`no-store`/`no-cache` or `vary: *`. */
function storable(response: Response): boolean {
  if (response.status !== 200 || response.headers.has('set-cookie')) return false;
  if (UNCACHEABLE_DIRECTIVE.test(response.headers.get('cache-control') ?? '')) return false;
  return response.headers.get('vary')?.trim() !== '*';
}

function mark(response: Response, status: EdgeCacheStatus, enabled: boolean): Response {
  if (!enabled) return response;
  try {
    response.headers.set(STATUS_HEADER, status);
    return response;
  } catch {
    const copy = new Response(response.body, response);
    copy.headers.set(STATUS_HEADER, status);
    return copy;
  }
}

/** A cached copy as the client should see it: the app's own `cache-control`, not the edge TTL. */
function fromCache(cached: Response): Response {
  const response = new Response(cached.body, cached);
  const origin = response.headers.get(ORIGIN_CACHE_CONTROL);
  response.headers.delete(ORIGIN_CACHE_CONTROL);
  if (origin === null || origin === '') response.headers.delete('cache-control');
  else response.headers.set('cache-control', origin);
  return response;
}

/**
 * Edge cache for public reads (Workers Cache API). A hit answers before the handler runs; a miss runs it and stores
 * a copy in the background (`waitUntil`). The route decides what is cacheable, not a list of paths: only `GET`s of
 * routes whose `access` is `'public'` without authentication, whose response schema has no personal, health or
 * secret field, from requests without `authorization` or `cookie`, and only 200s without `set-cookie`, `private`,
 * `no-store`, `no-cache` or `vary: *`. Everything else passes through untouched. Use it on the app or on a module;
 * a rate limiter placed before it still counts the hits.
 */
export function edgeCache<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: EdgeCacheOptions<TDeps>,
): MiddlewareHandler<TDeps> {
  const maxAge = options?.maxAge;
  if (typeof maxAge !== 'number' || !Number.isInteger(maxAge) || maxAge <= 0) {
    throw new TypeError('edgeCache: maxAge must be a positive whole number of seconds');
  }
  const header = options.header === true;
  const edgeTtl = 'public, s-maxage=' + maxAge;

  return async (ctx, next) => {
    const cache = options.cache ?? defaultCache();
    if (cache === undefined || !eligible(ctx, getRouteMeta(ctx))) {
      const response = await next();
      return response === undefined ? undefined : mark(response, 'BYPASS', header);
    }
    const key = new Request(options.key === undefined ? ctx.req.url : options.key(ctx), { method: 'GET' });
    const cached = await cache.match(key);
    if (cached !== undefined) return mark(fromCache(cached), 'HIT', header);

    const response = await next();
    if (response === undefined || !storable(response)) {
      return response === undefined ? undefined : mark(response, 'BYPASS', header);
    }
    const copy = new Response(response.clone().body, response);
    copy.headers.set(ORIGIN_CACHE_CONTROL, response.headers.get('cache-control') ?? '');
    copy.headers.set('cache-control', edgeTtl);
    copy.headers.delete(STATUS_HEADER);
    inBackground(ctx.runtime, () => cache.put(key, copy));
    return mark(response, 'MISS', header);
  };
}
