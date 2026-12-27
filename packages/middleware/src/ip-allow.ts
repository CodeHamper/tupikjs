import type { MiddlewareHandler } from '@tupik/core';
import { getClientIp, hasClientIp } from './client-ip.js';
import { problem } from './headers.js';
import { inRange, parseIp, parseRange } from './ip.js';

export interface IpAllowOptions {
  /** Allowed addresses or CIDR ranges, IPv4 and IPv6 (`10.0.0.0/8`, `2001:db8::/32`, `::1`). */
  allow: readonly string[];
}

/**
 * Lets through only clients whose IP (from `clientIp()`, registered before)
 * falls in `allow`; anything else, including an unknown IP, gets
 * `403 IP_FORBIDDEN`. Without `clientIp()` it throws (fail closed, 500).
 */
export function ipAllow<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: IpAllowOptions,
): MiddlewareHandler<TDeps> {
  if (!Array.isArray(options?.allow) || options.allow.length === 0) {
    throw new TypeError('ipAllow: allow must be a non-empty list of addresses or CIDR ranges');
  }
  const ranges = options.allow.map((entry) => parseRange(entry, 'ipAllow'));

  return async (ctx, next) => {
    if (!hasClientIp(ctx)) throw new Error('ipAllow: register clientIp() before ipAllow()');
    const text = getClientIp(ctx);
    const ip = text === undefined ? undefined : parseIp(text);
    if (ip === undefined || !ranges.some((range) => inRange(ip, range))) {
      return problem(403, 'IP_FORBIDDEN', 'Client address not allowed');
    }
    return next();
  };
}
