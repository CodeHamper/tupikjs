import type { MiddlewareHandler, TupikContext } from '@tupik/core';
import { maskIp } from '@tupik/infra';
import { inBackground } from './background.js';
import { getClientIp } from './client-ip.js';
import type { Awaitable } from './headers.js';
import { getTenantId } from './tenant.js';

type AuditContext<TDeps extends Record<string, unknown>> = TupikContext<TDeps, Record<string, unknown>>;

/** One access record. It never carries the request or response body. */
export interface AuditEvent {
  /** Start of the request, epoch ms. */
  at: number;
  method: string;
  /** Pathname, without the query string. */
  path: string;
  principal?: string;
  /** Verified tenant id (from `tenant()`). */
  tenant?: string;
  /** Route params that identify records (`patientId`, `id`...). */
  ids: Record<string, string>;
  /** Final status; 500 when the handler threw. */
  status: number;
  durationMs: number;
  /** Client IP from `clientIp()`, masked (IPv4 `/24`, IPv6 `/48`) unless `maskIp: false`. */
  ip?: string;
  /** From `requestId()`, when registered. */
  requestId?: string;
}

export interface AuditOptions<TDeps extends Record<string, unknown> = Record<string, unknown>> {
  /** Where events go (a D1 table, a queue, a log). Failures are swallowed. */
  sink: (event: AuditEvent, ctx: AuditContext<TDeps>) => Awaitable<void>;
  /** Who is acting (user id, API key owner). */
  principal?: (ctx: AuditContext<TDeps>) => string | undefined;
  /** Route params recorded in `ids`. Default: every param whose name ends in `id` (any case). */
  params?: readonly string[];
  /** Default `true`. */
  maskIp?: boolean;
  /** Clock in epoch ms. Default `Date.now`. */
  now?: () => number;
}

function pickIds(params: unknown, names: readonly string[] | undefined): Record<string, string> {
  const ids: Record<string, string> = {};
  if (typeof params !== 'object' || params === null) return ids;
  for (const [name, value] of Object.entries(params)) {
    if (typeof value !== 'string') continue;
    if (names === undefined ? /id$/i.test(name) : names.includes(name)) ids[name] = value;
  }
  return ids;
}

/**
 * Access trail: one `AuditEvent` per request (method, path, principal,
 * tenant, record ids from route params, status, duration, masked IP) handed
 * to `sink` after the response, through `waitUntil` when the runtime has it.
 * It never reads or records bodies. Register it after `clientIp`, `tenant`
 * and your authentication so their values are known.
 */
export function audit<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: AuditOptions<TDeps>,
): MiddlewareHandler<TDeps> {
  const { sink, principal, params } = options;
  if (typeof sink !== 'function') throw new TypeError('audit: sink is required');
  const masks = options.maskIp !== false;
  const now = options.now ?? Date.now;

  return async (ctx, next) => {
    const at = now();
    const start = performance.now();
    let status = 500;
    try {
      const response = await next();
      status = response === undefined ? 204 : response.status;
      return response;
    } finally {
      const event: AuditEvent = {
        at,
        method: ctx.req.method,
        path: new URL(ctx.req.url).pathname,
        ids: pickIds(ctx.params, params),
        status,
        durationMs: Math.round((performance.now() - start) * 1000) / 1000,
      };
      const who = principal?.(ctx);
      if (who !== undefined) event.principal = who;
      const tenantId = getTenantId(ctx);
      if (tenantId !== undefined) event.tenant = tenantId;
      const ip = getClientIp(ctx);
      if (ip !== undefined) event.ip = masks ? maskIp(ip) : ip;
      const id = ctx.rawStore.get('requestId');
      if (typeof id === 'string') event.requestId = id;
      inBackground(ctx.runtime, async () => sink(event, ctx));
    }
  };
}
