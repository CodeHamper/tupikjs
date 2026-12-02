import type { MiddlewareHandler, TupikContext } from '@tupik/core';
import { decorate } from './headers.js';

type CacheContext<TDeps extends Record<string, unknown>> = TupikContext<TDeps, Record<string, unknown>>;

export interface CacheControlOptions<TDeps extends Record<string, unknown> = Record<string, unknown>> {
  /** Value for anonymous, successful `GET`/`HEAD` responses (e.g. `'public, max-age=60'`). */
  value: string;
  /**
   * Whether the request is authenticated. Default: it carries `authorization`
   * or `cookie`, or the response sets a cookie. Authenticated responses get
   * `no-store`.
   */
  authenticated?: (ctx: CacheContext<TDeps>, response: Response | undefined) => boolean;
}

const NO_STORE = 'no-store';
const CACHEABLE_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD']);

function defaultAuthenticated(ctx: { readonly req: Request }, response: Response | undefined): boolean {
  const headers = ctx.req.headers;
  return headers.has('authorization') || headers.has('cookie') || response?.headers.has('set-cookie') === true;
}

/**
 * Sets `Cache-Control` per route: `value` on anonymous `GET`/`HEAD` 2xx/3xx
 * responses, `no-store` on everything else (authenticated requests, writes,
 * errors), so personal data never lands in a shared cache by accident. A
 * value the handler already set is kept.
 */
export function cacheControl<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: CacheControlOptions<TDeps>,
): MiddlewareHandler<TDeps> {
  const value = options?.value;
  if (typeof value !== 'string' || value.trim() === '' || /[\r\n]/.test(value)) {
    throw new TypeError('cacheControl: value must be a non-empty header value');
  }
  const authenticated = options.authenticated ?? defaultAuthenticated;

  return async (ctx, next) => {
    const response = await next();
    const status = response === undefined ? 204 : response.status;
    const cacheable =
      CACHEABLE_METHODS.has(ctx.req.method.toUpperCase()) &&
      status >= 200 &&
      status < 400 &&
      !authenticated(ctx, response === undefined ? undefined : response);
    return decorate(response, ctx.resHeaders, [['cache-control', cacheable ? value : NO_STORE]], false);
  };
}
