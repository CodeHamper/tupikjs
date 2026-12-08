import type { ResponseShaper } from './data-classes.js';
import type { TupikContext } from './types.js';

/**
 * Engine-private hook (not re-exported by the package barrel): installs a
 * loader that `ctx.body` runs on first read. Keyed by a symbol so it never
 * collides with user properties.
 */
export const DEFER_BODY: unique symbol = Symbol('tupik.deferBody');

export interface DeferrableBody {
  [DEFER_BODY]: (load: () => unknown) => void;
}

export function deferBody<TDeps extends Record<string, unknown>>(
  ctx: TupikContext<TDeps, Record<string, unknown>>,
  load: () => unknown,
): void {
  // Contexts built by `createContext` always carry the hook; user-built
  // context objects without it fall back to an eager parse.
  const target = ctx as TupikContext<TDeps, Record<string, unknown>> & Partial<DeferrableBody>;
  if (target[DEFER_BODY] === undefined) target.body = load();
  else target[DEFER_BODY](load);
}

/** Engine-private slot for the route's response shaper, applied by `ctx.json`. */
export const SHAPE_RESPONSE: unique symbol = Symbol('tupik.shapeResponse');

export interface ShapeableResponse {
  [SHAPE_RESPONSE]: ResponseShaper | undefined;
}

/** Installs `shaper` on contexts built by `createContext` (user-built contexts are left as is). */
export function setResponseShaper(ctx: object, shaper: ResponseShaper): void {
  if (SHAPE_RESPONSE in ctx) (ctx as ShapeableResponse)[SHAPE_RESPONSE] = shaper;
}

/** Engine-private slot for the matched route's meta, read through `getRouteMeta`. */
export const ROUTE_META: unique symbol = Symbol('tupik.routeMeta');

/** Records the matched route's meta on contexts built by `createContext`. */
export function setRouteMeta(ctx: object, meta: unknown): void {
  if (ROUTE_META in ctx) (ctx as { [ROUTE_META]: unknown })[ROUTE_META] = meta;
}

/**
 * Engine-private views of a context's response draft: the status set through
 * `ctx.status()` (`undefined` when never called) and the custom headers
 * (`undefined` while none was set, so reading them never allocates).
 */
export const OWN_STATUS: unique symbol = Symbol('tupik.ownStatus');
export const OWN_HEADERS: unique symbol = Symbol('tupik.ownHeaders');

export interface ResponseDraft {
  readonly [OWN_STATUS]: number | undefined;
  readonly [OWN_HEADERS]: Headers | undefined;
}

type HeaderSource = Pick<TupikContext, 'resHeaders'> & Partial<ResponseDraft>;

/** Status explicitly set on `ctx`, if any. */
export function ownStatus(ctx: object): number | undefined {
  return (ctx as Partial<ResponseDraft>)[OWN_STATUS];
}

/** Custom response headers of `ctx` (user-built contexts expose `resHeaders` only). */
export function ownHeaders(ctx: HeaderSource): Headers | undefined {
  return OWN_HEADERS in ctx ? ctx[OWN_HEADERS] : ctx.resHeaders;
}

/** `content-*` headers describe the body and would mislabel an error body; `Content-Security-Policy*` stays. */
const BODY_HEADER = /^content-(?!sec)/;

/**
 * Copies the headers of `source` that `target` lacks. For a failure response
 * (`failure`), `set-cookie` (a session issued before the throw) and the
 * `BODY_HEADER` ones are left out.
 */
function addMissing(target: Headers, source: Headers, failure: boolean): void {
  source.forEach((value, name) => {
    if (name !== 'set-cookie' && !target.has(name) && !(failure && BODY_HEADER.test(name))) target.set(name, value);
  });
  if (failure) return;
  const cookies = new Set(target.getSetCookie());
  for (const cookie of source.getSetCookie()) {
    if (!cookies.has(cookie)) {
      cookies.add(cookie);
      target.append('set-cookie', cookie);
    }
  }
}

/**
 * Adds the headers set on `ctx` (`ctx.header()`, middleware such as CORS) that
 * `response` lacks; the response's own values win. Used for error responses and
 * for the downstream response a middleware returned nothing for. A response
 * with immutable headers (e.g. from `fetch`) is copied first. `failure` marks
 * an error response built by the engine (see `addMissing`).
 */
export function withContextHeaders(response: Response, ctx: HeaderSource, failure = false): Response {
  const own = ownHeaders(ctx);
  if (own === undefined) return response;
  try {
    addMissing(response.headers, own, failure);
    return response;
  } catch {
    const copy = new Response(response.body, response);
    addMissing(copy.headers, own, failure);
    return copy;
  }
}

/** A value `await` would unwrap (handler results, validator results); the cast only probes `then`. */
export function isThenable<T>(value: T | PromiseLike<T>): value is PromiseLike<T> {
  return typeof value === 'object' && value !== null && typeof (value as { then?: unknown }).then === 'function';
}

/** `run` behind a promise: a synchronous result resolves it, a synchronous throw rejects it. */
export function promised<A extends unknown[], R>(run: (...args: A) => R | Promise<R>): (...args: A) => Promise<R> {
  return (...args) => {
    try {
      return Promise.resolve(run(...args));
    } catch (error) {
      return Promise.reject(error);
    }
  };
}
