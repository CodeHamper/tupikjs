import type { ExecutionContextLike } from '@tupik/core';

export type { ExecutionContextLike } from '@tupik/core';

/**
 * Structural subset of `@tupik/core` apps accepted by the edge adapter.
 * `env`/`executionCtx` are forwarded to `ctx.runtime` (Cloudflare Workers).
 */
export interface EdgeApp {
  fetch(request: Request, env?: unknown, executionCtx?: ExecutionContextLike): Promise<Response>;
}

/** WinterCG-style Fetch handler; Workers pass `env` and `ctx` as extra arguments. */
export type EdgeHandler<TEnv = unknown> = (
  request: Request,
  env?: TEnv,
  executionCtx?: ExecutionContextLike,
) => Promise<Response>;
