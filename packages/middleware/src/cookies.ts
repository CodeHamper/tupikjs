import { parseCookies } from '@tupik/core';
import type { MiddlewareHandler } from '@tupik/core';

/** Single implementation lives in `@tupik/core` (also behind `ctx.cookie`/`ctx.setCookie`). */
export { parseCookies, serializeCookie } from '@tupik/core';
export type { CookieOptions } from '@tupik/core';

/**
 * Parses the incoming `cookie` header and stores the record at
 * `ctx.rawStore.get('cookies')`. It reads the request only: no `set-cookie`
 * header is ever added. Pair it with `serializeCookie` (or `ctx.setCookie`)
 * when a handler needs to write a cookie.
 */
export function cookies<TDeps extends Record<string, unknown> = Record<string, unknown>>(): MiddlewareHandler<TDeps> {
  return async (ctx, next) => {
    ctx.rawStore.set('cookies', parseCookies(ctx.req.headers.get('cookie')));
    return next();
  };
}
