import type { MiddlewareHandler } from '@tupik/core';
import { getClientIp, hasClientIp } from './client-ip.js';
import { problem } from './headers.js';

export interface IpAllowOptions {
  /** Allowed addresses or CIDR ranges, IPv4 and IPv6 (`10.0.0.0/8`, `2001:db8::/32`, `::1`). */
  allow: readonly string[];
}

interface Range {
  readonly bytes: Uint8Array;
  readonly prefix: number;
}

function parseIpv4(text: string): Uint8Array | undefined {
  const parts = text.split('.');
  if (parts.length !== 4) return undefined;
  const out = new Uint8Array(4);
  for (const [index, part] of parts.entries()) {
    if (!/^\d{1,3}$/.test(part) || Number(part) > 255) return undefined;
    out[index] = Number(part);
  }
  return out;
}

function parseIpv6Groups(text: string): number[] | undefined {
  if (text === '') return [];
  const groups: number[] = [];
  const parts = text.split(':');
  for (const [index, part] of parts.entries()) {
    if (index === parts.length - 1 && part.includes('.')) {
      const v4 = parseIpv4(part);
      if (v4 === undefined) return undefined;
      groups.push(((v4[0] ?? 0) << 8) | (v4[1] ?? 0), ((v4[2] ?? 0) << 8) | (v4[3] ?? 0));
    } else if (/^[0-9a-f]{1,4}$/i.test(part)) {
      groups.push(parseInt(part, 16));
    } else {
      return undefined;
    }
  }
  return groups;
}

function parseIpv6(text: string): Uint8Array | undefined {
  const halves = text.split('::');
  if (halves.length > 2) return undefined;
  const left = parseIpv6Groups(halves[0] ?? '');
  const right = halves.length === 2 ? parseIpv6Groups(halves[1] ?? '') : [];
  if (left === undefined || right === undefined) return undefined;
  const missing = 8 - left.length - right.length;
  if (halves.length === 2 ? missing < 1 : missing !== 0) return undefined;
  const groups = [...left, ...Array<number>(missing).fill(0), ...right];
  const out = new Uint8Array(16);
  for (const [index, group] of groups.entries()) {
    out[index * 2] = group >> 8;
    out[index * 2 + 1] = group & 0xff;
  }
  return out;
}

const MAPPED_PREFIX = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xff, 0xff];

/** IPv4 → 4 bytes, IPv6 → 16 bytes; an IPv4-mapped IPv6 address becomes its IPv4. */
export function parseIp(text: string): Uint8Array | undefined {
  if (!text.includes(':')) return parseIpv4(text);
  const bytes = parseIpv6(text.replace(/%.*$/, ''));
  if (bytes === undefined) return undefined;
  return MAPPED_PREFIX.every((value, index) => bytes[index] === value) ? bytes.slice(12) : bytes;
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
