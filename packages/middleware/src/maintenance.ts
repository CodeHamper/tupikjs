import type { MiddlewareHandler, TupikContext } from '@tupik/core';
import { problem } from './headers.js';
import type { Awaitable } from './headers.js';

type MaintenanceContext<TDeps extends Record<string, unknown>> = TupikContext<TDeps, Record<string, unknown>>;

export interface MaintenanceOptions<TDeps extends Record<string, unknown> = Record<string, unknown>> {
  /** Turns the gate on: a constant or a per-request check (flag in KV, env var...). */
  enabled: boolean | ((ctx: MaintenanceContext<TDeps>) => Awaitable<boolean>);
  /** `Retry-After`: seconds (integer) or the date the window ends. */
  retryAfter?: number | Date;
  /** Requests let through during maintenance (health checks, the ops team). */
  allow?: (ctx: MaintenanceContext<TDeps>) => Awaitable<boolean>;
}

/**
 * Answers `503 MAINTENANCE` (RFC 9457) with `Retry-After` while `enabled`,
 * except for requests `allow` accepts.
 */
export function maintenance<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: MaintenanceOptions<TDeps>,
): MiddlewareHandler<TDeps> {
  const { enabled, retryAfter, allow } = options;
  let retry: string | undefined;
  if (typeof retryAfter === 'number') {
    if (!Number.isSafeInteger(retryAfter) || retryAfter < 0) throw new TypeError('maintenance: retryAfter must be an integer >= 0');
    retry = String(retryAfter);
  } else if (retryAfter instanceof Date) {
    if (Number.isNaN(retryAfter.getTime())) throw new TypeError('maintenance: retryAfter must be a valid Date');
    retry = retryAfter.toUTCString();
  }
  const headers: ReadonlyArray<readonly [string, string]> = retry === undefined ? [] : [['retry-after', retry]];

  return async (ctx, next) => {
    const on = typeof enabled === 'function' ? await enabled(ctx) : enabled;
    if (!on || (allow !== undefined && (await allow(ctx)))) return next();
    return problem(503, 'MAINTENANCE', 'Service under maintenance', headers);
  };
}
