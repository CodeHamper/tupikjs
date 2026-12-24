import type { MiddlewareHandler } from '@tupik/core';
import { getClientIp, hasClientIp } from './client-ip.js';
import { problem } from './headers.js';
import { parseIp } from './ip.js';

export interface IpAllowOptions {
  /** Allowed addresses or CIDR ranges, IPv4 and IPv6 (`10.0.0.0/8`, `2001:db8::/32`, `::1`). */
  allow: readonly string[];
}

interface Range {
  readonly bytes: Uint8Array;
  readonly prefix: number;
}

function parseRange(entry: string): Range {
  const [address = '', prefixText, extra] = entry.trim().split('/');
  const bytes = parseIp(address);
  const max = bytes === undefined ? 0 : bytes.length * 8;
  const prefix = prefixText === undefined ? max : /^\d{1,3}$/.test(prefixText) ? Number(prefixText) : -1;
  if (bytes === undefined || extra !== undefined || prefix < 0 || prefix > max) {
    throw new TypeError(`ipAllow: invalid address or CIDR range ${JSON.stringify(entry)}`);
  }
  return { bytes, prefix };
}

function inRange(ip: Uint8Array, range: Range): boolean {
  if (ip.length !== range.bytes.length) return false;
  const full = range.prefix >> 3;
  for (let index = 0; index < full; index += 1) if (ip[index] !== range.bytes[index]) return false;
  const rest = range.prefix & 7;
  if (rest === 0) return true;
  const mask = (0xff << (8 - rest)) & 0xff;
  return ((ip[full] ?? 0) & mask) === ((range.bytes[full] ?? 0) & mask);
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
  const ranges = options.allow.map(parseRange);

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
