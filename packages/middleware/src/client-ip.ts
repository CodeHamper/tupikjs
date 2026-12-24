import type { MiddlewareHandler } from '@tupik/core';
import { ipAddress } from './ip.js';

/**
 * Which network layer the client IP comes from:
 * - `'cloudflare'`: only `cf-connecting-ip` (set by Cloudflare, which drops
 *   client copies). Use when every request reaches the app through Cloudflare.
 * - `'proxy'`: `x-forwarded-for`, read from the right, skipping the
 *   `trustedHops - 1` entries appended by your own proxies.
 */
export type RateLimitTrust = 'cloudflare' | 'proxy';

export interface ClientIpOptions {
  trust: RateLimitTrust;
  /**
   * Number of proxies you control in front of the app (only with `trust: 'proxy'`). An integer >= 1; anything else
   * throws at creation. Default 1. It must be the exact number, on every path to the app: with a higher one, a client
   * that comes through fewer proxies chooses the entry that is read. An `x-forwarded-for` with fewer entries than
   * this gives no IP.
   */
  trustedHops?: number;
}

/** Key of the resolved IP in `ctx.rawStore` (`undefined` when unknown). */
const CLIENT_IP = 'clientIp';

/** Validates a trust model; shared by `clientIp` and `rateLimit` so both resolve the same IP. */
export function checkClientIpOptions(
  options: { trust: unknown; trustedHops?: number | undefined },
  label: string,
): ClientIpOptions {
  const { trust, trustedHops } = options;
  if (trust !== 'cloudflare' && trust !== 'proxy') {
    throw new TypeError(`${label}: trust must be 'cloudflare' or 'proxy'`);
  }
  if (trustedHops === undefined) return { trust };
  if (trust !== 'proxy' || !Number.isInteger(trustedHops) || trustedHops < 1) {
    throw new TypeError(`${label}: trustedHops must be an integer >= 1 and requires trust: 'proxy'`);
  }
  return { trust, trustedHops };
}

/**
 * Client IP under an explicit trust model, or `undefined` when it cannot be
 * determined: the header is missing, has fewer entries than `trustedHops`, or
 * the entry is not an IP address (a port or an IPv6 zone after it is dropped, and
 * `::ffff:192.0.2.1` gives `192.0.2.1`). Never falls back
 * to another entry or header: a client can forge any header your edge does not
 * overwrite.
 */
export function resolveClientIp(headers: { get(name: string): string | null }, options: ClientIpOptions): string | undefined {
  if (options.trust === 'cloudflare') return ipAddress(headers.get('cf-connecting-ip') ?? '');
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded === null) return undefined;
  const hops = forwarded.split(',');
  // Each proxy appends the peer it received from: the entry added by the
  // outermost trusted proxy sits `trustedHops` positions from the right.
  return ipAddress(hops[hops.length - (options.trustedHops ?? 1)] ?? '');
}

/**
 * Resolves the client IP once, with the same trust rules as `rateLimit`, and
 * stores it for `getClientIp(ctx)`: `logger`, `audit`, `ipAllow`, `captcha`
 * and `rateLimit({ keyGenerator: getClientIp })` then agree on one value.
 */
export function clientIp<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: ClientIpOptions,
): MiddlewareHandler<TDeps> {
  if (typeof options !== 'object' || options === null) throw new TypeError('clientIp: options is required');
  const ipOptions = checkClientIpOptions(options, 'clientIp');
  return (ctx, next) => {
    ctx.rawStore.set(CLIENT_IP, resolveClientIp(ctx.req.headers, ipOptions));
    return next();
  };
}

/** The IP stored by `clientIp()`, or `undefined` when unknown or when `clientIp()` did not run. */
export function getClientIp(ctx: { readonly rawStore: Map<string, unknown> }): string | undefined {
  const value = ctx.rawStore.get(CLIENT_IP);
  return typeof value === 'string' ? value : undefined;
}

/** True once `clientIp()` ran for this request (even if the IP is unknown). */
export function hasClientIp(ctx: { readonly rawStore: Map<string, unknown> }): boolean {
  return ctx.rawStore.has(CLIENT_IP);
}
