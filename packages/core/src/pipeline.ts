import { isThenable, ownHeaders, promised, ownStatus, withContextHeaders } from './internal.js';
import type { Handler, HandlerResult, MiddlewareHandler, RouteSchema, TupikContext } from './types.js';

export type Next = () => Promise<Response | void>;

export type ComposedHandler<TDeps extends Record<string, unknown>> = (
  ctx: TupikContext<TDeps, Record<string, unknown>>,
) => Promise<Response | void>;

/**
 * Flattens a middleware list into one dispatcher. Calling 'next' advances an
 * index instead of nesting routers, so middleware order stays deterministic.
 *
 * `dispatch` is not `async`: a middleware's own promise is returned as is (no
 * extra microtask hop per layer), and synchronous throws or a repeated `next()`
 * still surface as rejections.
 *
 * A middleware that resolves with nothing after `await next()` passes the
 * downstream response through, with the headers it set on `ctx` after `next()`
 * added (`async (ctx, next) => { await next(); ctx.header('x-time', t); }`).
 */
export function compose<TDeps extends Record<string, unknown>>(
  middlewares: readonly MiddlewareHandler<TDeps>[],
): ComposedHandler<TDeps> {
  const stack = middlewares.slice();

  return (ctx) => {
    let index = -1;
    let last: Response | undefined;
    const settle = (response: Response | void): Response | undefined => {
      if (response instanceof Response) last = response;
      else if (last !== undefined) last = withContextHeaders(last, ctx);
      return last;
    };

    const dispatch = (position: number): Promise<Response | void> => {
      if (position <= index) {
        return Promise.reject(new Error('next() called multiple times'));
      }
      index = position;

      const middleware = stack[position];
      if (!middleware) return Promise.resolve(undefined);

      try {
        return Promise.resolve(middleware(ctx, () => dispatch(position + 1))).then(settle);
      } catch (error) {
        return Promise.reject(error);
      }
    };

    return dispatch(0);
  };
}

type AnyContext = TupikContext<Record<string, unknown>, Record<string, unknown>>;

/**
 * Normalizes a handler result into a `Response`. When `ctx` is given, objects
 * and strings are serialized through `ctx.json`/`ctx.text`, so `ctx.status()`
 * and headers set via `ctx.header()` (including by middleware) are preserved;
 * `undefined` becomes an empty response with the `ctx.status()` code (204 when
 * none was set) that keeps those headers.
 */
export function toResponse(
  result: HandlerResult,
  ctx?: Pick<AnyContext, 'json' | 'text' | 'resHeaders'>,
): Response {
  if (result instanceof Response) return result;

  if (result === undefined) {
    if (ctx === undefined) return new Response(null, { status: 204 });
    const status = ownStatus(ctx) ?? 204;
    const headers = ownHeaders(ctx);
    return headers === undefined ? new Response(null, { status }) : new Response(null, { status, headers: new Headers(headers) });
  }

  if (typeof result === 'string') {
    if (ctx !== undefined) return ctx.text(result);
    return new Response(result, {
      status: 200,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    });
  }

  if (ctx !== undefined) return ctx.json(result);
  return new Response(JSON.stringify(result), {
    status: 200,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}

/**
 * Compiles a route's middleware + handler once (at registration) into a runner
 * that may answer synchronously: a route without middleware calls the handler
 * directly, so a synchronous result is serialized without any `await` and only
 * a promise result adds one `then`. Synchronous throws propagate as throws.
 */
export function createRunner<TDeps extends Record<string, unknown>>(
  middlewares: readonly MiddlewareHandler<TDeps>[],
  handler: Handler<TDeps, RouteSchema>,
): (ctx: TupikContext<TDeps, Record<string, unknown>>) => Response | Promise<Response> {
  const runHandler = (ctx: TupikContext<TDeps, Record<string, unknown>>): Response | Promise<Response> => {
    // Runtime schema validation (Step 4) guarantees the handler receives the
    // input shape declared in its contract; the pipeline carries it untyped.
    const result = handler(ctx as Parameters<typeof handler>[0]);
    return isThenable(result) ? Promise.resolve(result).then((value) => toResponse(value, ctx)) : toResponse(result, ctx);
  };

  if (middlewares.length === 0) return runHandler;

  const run = compose<TDeps>([...middlewares, (ctx) => Promise.resolve(runHandler(ctx))]);

  return (ctx) => run(ctx).then((response) => response ?? toResponse(undefined, ctx));
}

/** `createRunner` behind a promise: synchronous results and throws become a resolved/rejected promise. */
export function createPipeline<TDeps extends Record<string, unknown>>(
  middlewares: readonly MiddlewareHandler<TDeps>[],
  handler: Handler<TDeps, RouteSchema>,
): (ctx: TupikContext<TDeps, Record<string, unknown>>) => Promise<Response> {
  return promised(createRunner(middlewares, handler));
}
