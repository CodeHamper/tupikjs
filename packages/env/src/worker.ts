import type { EnvDefinition, EnvResult, EnvShape, EnvSource, EnvValues } from './env.js';

export interface WithEnvOptions {
  /** Receives the `EnvError` message (variable names, never values). Default `console.error`. */
  log?: (message: string) => void;
}

/** RFC 9457 body: no detail, the reason is only in the log. */
const FAILURE_BODY = JSON.stringify({ type: 'about:blank', title: 'Internal Server Error', status: 500 });
/** Cache key for a missing or primitive env. */
const NO_ENV = {};

/**
 * Workers `fetch` that validates the env once per isolate (per env object) on
 * the first request and calls `handler` with the typed env. An invalid env
 * logs every problem once and answers a generic 500 to every request: the app
 * never runs with a broken configuration.
 *
 * `export default { fetch: withEnv(env, (request, vars, ctx) => app.fetch(request, vars, ctx)) }`
 */
export function withEnv<TShape extends EnvShape, TContext = unknown>(
  definition: EnvDefinition<TShape>,
  handler: (request: Request, env: EnvValues<TShape>, ctx: TContext) => Response | Promise<Response>,
  options: WithEnvOptions = {},
): (request: Request, env: unknown, ctx: TContext) => Promise<Response> {
  const log = options.log ?? ((message: string) => console.error('[tupik] ' + message));
  const results = new WeakMap<object, EnvResult<TShape>>();

  return async (request, env, ctx) => {
    const key = typeof env === 'object' && env !== null ? env : NO_ENV;
    let result = results.get(key);
    if (result === undefined) {
      result = definition.safeParse(key as EnvSource);
      results.set(key, result);
      if (!result.ok) log(result.error.message);
    }
    if (!result.ok) return new Response(FAILURE_BODY, { status: 500, headers: { 'content-type': 'application/problem+json' } });
    return handler(request, result.env, ctx);
  };
}
