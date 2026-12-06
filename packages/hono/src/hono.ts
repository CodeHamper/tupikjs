import type { ExecutionContextLike } from '@tupik/core';
import { Hono } from 'hono';
import type { Context, Env, MiddlewareHandler } from 'hono';
import { basePath as honoBasePath } from 'hono/route';
import type { MountableApp, ToHonoOptions, TupikHandlerOptions } from './types.js';

/** Hono context of each forwarded request, read by `honoAuthenticate`. */
const honoContexts = new WeakMap<object, Context>();

/** Hono throws when the runtime gave no execution context (Node.js, Bun). */
function executionContextOf(c: Context): ExecutionContextLike | undefined {
  try {
    return c.executionCtx;
  } catch {
    return undefined;
  }
}

/** `raw` with `prefix` removed from its path; the same object when there is nothing to remove. */
function stripPrefix(raw: Request, prefix: string): Request {
  const base = prefix.endsWith('/') ? prefix.slice(0, -1) : prefix;
  if (base === '') return raw;
  const url = new URL(raw.url);
  const { pathname } = url;
  if (!pathname.startsWith(base)) return raw;
  const rest = pathname.slice(base.length);
  if (rest !== '' && !rest.startsWith('/')) return raw;
  url.pathname = rest === '' ? '/' : rest;
  // Same method, headers, body stream and signal; only the URL changes.
  return new Request(url, raw);
}

/**
 * Hono handler that serves requests with a Tupik app: `c.req.raw`, `c.env`
 * and `c.executionCtx` (`waitUntil`) reach the app, whose `Response` (headers
 * and streams included) goes back to Hono untouched.
 *
 * ```ts
 * hono.all('/v2/*', tupikHandler(app, { basePath: '/v2' }));
 * ```
 */
export function tupikHandler<E extends Env = Env>(app: MountableApp, options: TupikHandlerOptions = {}): MiddlewareHandler<E> {
  const { basePath, fallthrough = false } = options;
  return async (c, next) => {
    const request = stripPrefix(c.req.raw, basePath ?? honoBasePath(c));
    // Asked of the app before serving, so the app's own 404 and 405 handlers are never replaced, and the order of the Hono routes does not matter.
    if (fallthrough && !app.matches(request)) {
      await next();
      return;
    }
    honoContexts.set(request, c);
    return app.fetch(request, c.env, executionContextOf(c));
  };
}

/**
 * Hono sub-app that serves every path with a Tupik app, for
 * `hono.route('/v2', toHono(app))`. The `/v2` prefix is removed, so the Tupik
 * routes are declared without it.
 */
export function toHono<E extends Env = Env>(app: MountableApp, options: ToHonoOptions = {}): Hono<E> {
  return new Hono<E>().all('/*', tupikHandler<E>(app, options));
}

/**
 * `authenticate` for `createApp` that reads the principal Hono already
 * resolved: `createApp({ authenticate: honoAuthenticate((c) => c.get('user')) })`.
 * Requests that did not come through `tupikHandler`/`toHono` are anonymous.
 */
export function honoAuthenticate<TPrincipal, E extends Env = Env>(
  read: (c: Context<E>) => TPrincipal | null | undefined | Promise<TPrincipal | null | undefined>,
): (ctx: { readonly req: object }) => TPrincipal | null | undefined | Promise<TPrincipal | null | undefined> {
  return (ctx) => {
    const c = honoContexts.get(ctx.req);
    // The stored context is the one Hono passed to a handler typed with the
    // caller's `E`; the WeakMap only erases that type parameter.
    return c === undefined ? null : read(c as unknown as Context<E>);
  };
}
