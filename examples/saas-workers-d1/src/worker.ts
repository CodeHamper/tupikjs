// Cloudflare Workers entry (`wrangler.jsonc` → main). Loads the Argon2id wasm the way Workers require.
import '@tupik/password/workers';
import { withEnv } from '@tupik/env';
import type { ExecutionContextLike } from '@tupik/core';
import { createSaasApp } from './app.js';
import type { SaasApp } from './app.js';
import { env } from './env.js';

// The Durable Object class behind `RATE_LIMITER` must be exported by the Worker.
export { RateLimitDurableObject } from '@tupik/middleware';

let app: SaasApp | undefined;

export default {
  fetch: withEnv(env, (request, vars, ctx: ExecutionContextLike) => (app ??= createSaasApp(vars)).fetch(request, vars, ctx)),
};
