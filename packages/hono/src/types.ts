import type { ExecutionContextLike } from '@tupik/core';

/**
 * Structural subset of a `@tupik/core` app accepted by the Hono adapter.
 * `notFound` is used only with `fallthrough`.
 */
export interface MountableApp {
  fetch(request: Request, env?: unknown, executionCtx?: ExecutionContextLike): Promise<Response>;
  notFound(handler: (ctx: { readonly req: object }) => Response): unknown;
}

export interface TupikHandlerOptions {
  /**
   * Prefix removed from the path before the Tupik app sees it. Default: the
   * prefix of `hono.route('/prefix', ...)` (with its params filled in), or
   * none. Pass it when mounting with a pattern: `hono.all('/v2/*', tupikHandler(app, { basePath: '/v2' }))`.
   */
  basePath?: string;
  /**
   * Paths the Tupik app has no route for go to the next Hono handler instead
   * of a Tupik 404. Registers the app's `notFound` handler, so do not set your
   * own. Only unmatched paths fall through: a 404 from a handler or from
   * `access.owner` is returned as is. Default `false`.
   */
  fallthrough?: boolean;
}

/** Options of `toHono`: the prefix comes from `hono.route`. */
export type ToHonoOptions = Omit<TupikHandlerOptions, 'basePath'>;
