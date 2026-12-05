import type { ExecutionContextLike } from '@tupik/core';

/**
 * Structural subset of a `@tupik/core` app accepted by the Hono adapter.
 * `matches` is used only with `fallthrough`.
 */
export interface MountableApp {
  fetch(request: Request, env?: unknown, executionCtx?: ExecutionContextLike): Promise<Response>;
  matches(request: Request): boolean;
}

export interface TupikHandlerOptions {
  /**
   * Prefix removed from the path before the Tupik app sees it. Default: the
   * prefix of `hono.route('/prefix', ...)` (with its params filled in), or
   * none. Pass it when mounting with a pattern: `hono.all('/v2/*', tupikHandler(app, { basePath: '/v2' }))`.
   */
  basePath?: string;
  /**
   * Requests the Tupik app has no route for (no path, or no route with that
   * method) go to the next Hono handler instead of a Tupik 404 or 405. The app
   * is not changed (its `notFound` stays yours). Only unmatched requests fall
   * through: a 404 from a handler or from `access.owner` is returned as is.
   * Default `false`.
   */
  fallthrough?: boolean;
}

/** Options of `toHono`: the prefix comes from `hono.route`. */
export type ToHonoOptions = Omit<TupikHandlerOptions, 'basePath'>;
