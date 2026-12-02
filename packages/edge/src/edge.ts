import type { RuntimeBindings } from '@tupik/core';
import type { EdgeApp, EdgeHandler } from './types.js';

/** Zero-conversion Fetch adapter for Edge runtimes (Cloudflare, Fastly, Deno). */
export function toEdgeHandler<TEnv = unknown>(app: EdgeApp): EdgeHandler<TEnv> {
  return (request, env, executionCtx) => app.fetch(request, env, executionCtx);
}

/**
 * Worker-style module export: `export default createEdgeWorker<Env>(app);`.
 * Cloudflare calls `fetch(request, env, ctx)`; both reach handlers as `ctx.runtime`.
 */
export function createEdgeWorker<TEnv = unknown>(app: EdgeApp): { fetch: EdgeHandler<TEnv> } {
  return { fetch: toEdgeHandler<TEnv>(app) };
}

/**
 * Typed access to Worker bindings from a handler: `getEnv<Env>(ctx).MY_KV`.
 * Throws when the runtime did not provide an `env` (Deno, Fastly, tests).
 */
export function getEnv<TEnv>(ctx: { readonly runtime: RuntimeBindings }): TEnv {
  const env = ctx.runtime.env;
  if (env === undefined) {
    throw new Error('No platform env available: the runtime did not pass bindings to fetch()');
  }
  // `env` is the opaque bindings object the platform passed to `fetch`; its
  // shape is declared by the application (wrangler bindings), not by Tupik.
  return env as TEnv;
}
