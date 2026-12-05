import type { MiddlewareHandler } from '@tupik/core';
import { applyHeaders } from './headers.js';
import type { HeaderEntries } from './headers.js';

export interface HstsOptions {
  /** Seconds. */
  maxAge: number;
  /** Default `true`. */
  includeSubDomains?: boolean;
  /** Default `false`. */
  preload?: boolean;
}

export interface HelmetOptions {
  /** Default `default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`; `false` disables. An explicit string overrides the app's value. */
  contentSecurityPolicy?: string | false;
  /** `strict-transport-security`; off by default. `true` = 180 days + includeSubDomains. */
  hsts?: boolean | HstsOptions;
  /** Default `no-referrer`. */
  referrerPolicy?: string;
}

const DEFAULT_CSP = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'";
const DEFAULT_HSTS_MAX_AGE = 15_552_000;

function hstsValue(hsts: boolean | HstsOptions | undefined): string | undefined {
  if (hsts === undefined || hsts === false) return undefined;
  const config: HstsOptions = hsts === true ? { maxAge: DEFAULT_HSTS_MAX_AGE } : hsts;
  if (!Number.isFinite(config.maxAge) || config.maxAge < 0) {
    throw new RangeError('helmet: hsts.maxAge must be a finite number of seconds, 0 or more');
  }
  let value = 'max-age=' + Math.floor(config.maxAge);
  if (config.includeSubDomains !== false) value += '; includeSubDomains';
  if (config.preload === true) value += '; preload';
  return value;
}

/**
 * Security response headers. Values the app already set are kept, except
 * `content-security-policy` when one is passed explicitly in the options.
 */
export function helmet<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: HelmetOptions = {},
): MiddlewareHandler<TDeps> {
  const soft: Array<[string, string]> = [
    ['x-content-type-options', 'nosniff'],
    ['x-frame-options', 'DENY'],
    ['referrer-policy', options.referrerPolicy ?? 'no-referrer'],
    ['cross-origin-opener-policy', 'same-origin'],
    ['cross-origin-resource-policy', 'same-origin'],
    ['permissions-policy', 'camera=(), microphone=(), geolocation=()'],
  ];
  const hard: Array<[string, string]> = [];
  const csp = options.contentSecurityPolicy;
  if (csp === undefined) soft.push(['content-security-policy', DEFAULT_CSP]);
  else if (csp !== false) hard.push(['content-security-policy', csp]);
  const hsts = hstsValue(options.hsts);
  if (hsts !== undefined) soft.push(['strict-transport-security', hsts]);
  const softEntries: HeaderEntries = soft;
  const hardEntries: HeaderEntries = hard;

  return async (ctx, next) => {
    // Set on `ctx.resHeaders` before `next()`: the engine builds error responses
    // (500, 404, 405) from them, and a 204 for `undefined`.
    const own = ctx.resHeaders;
    for (const [name, value] of softEntries) if (!own.has(name)) own.set(name, value);
    for (const [name, value] of hardEntries) own.set(name, value);
    const response = await next();
    if (response === undefined) {
      // A handler's own header must not beat an explicit option: apply the hard ones again.
      for (const [name, value] of hardEntries) own.set(name, value);
      return undefined;
    }
    return applyHeaders(applyHeaders(response, softEntries, false), hardEntries, true);
  };
}
