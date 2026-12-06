import type { MiddlewareHandler, TupikContext } from '@tupik/core';
import { getClientIp } from './client-ip.js';
import { problem } from './headers.js';
import { optionalNumber } from './numeric-options.js';

type CaptchaContext<TDeps extends Record<string, unknown>> = TupikContext<TDeps, Record<string, unknown>>;
type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export interface CaptchaOptions<TDeps extends Record<string, unknown> = Record<string, unknown>> {
  /** Turnstile secret key. Missing or empty throws at creation unless `allowMissingSecretInDev`. */
  secret: string | undefined;
  /** Skip verification when `secret` is missing. Only for local dev; ignored (throws) with `production: true`. */
  allowMissingSecretInDev?: boolean;
  /** Set from your environment: with `true`, a missing secret always throws. */
  production?: boolean;
  /** Reads the token. Default: the `cf-turnstile-response` header, then the JSON body field of that name. */
  token?: (ctx: CaptchaContext<TDeps>) => string | undefined;
  /** Expected `hostname` in the siteverify answer. */
  hostname?: string;
  /** Expected widget `action`. */
  action?: string;
  /** Methods checked. Default `POST`, `PUT`, `PATCH`, `DELETE`. */
  methods?: readonly string[];
  /** Injectable `fetch` (tests). Default `globalThis.fetch`. */
  fetch?: FetchLike;
  /** Siteverify budget. Default 10 000 ms; a timeout fails closed. */
  timeoutMs?: number;
}

const SITEVERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const FIELD = 'cf-turnstile-response';
const MAX_TOKEN = 2048;
const UNSAFE_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'] as const;

interface Siteverify {
  success?: unknown;
  hostname?: unknown;
  action?: unknown;
}

function defaultToken(ctx: { readonly req: Request; readonly body: unknown }): string | undefined {
  const header = ctx.req.headers.get(FIELD);
  if (header !== null) return header;
  const body = ctx.body;
  if (typeof body !== 'object' || body === null) return undefined;
  const value = (body as Record<string, unknown>)[FIELD];
  return typeof value === 'string' ? value : undefined;
}

/**
 * Cloudflare Turnstile verification, failing closed: an invalid or missing
 * token answers `403 CAPTCHA_INVALID` and an unreachable siteverify
 * `503 CAPTCHA_UNAVAILABLE`. The client IP from `clientIp()` is sent as
 * `remoteip` when known. Without a secret the factory throws, unless
 * `allowMissingSecretInDev: true` (never with `production: true`).
 */
export function captcha<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: CaptchaOptions<TDeps>,
): MiddlewareHandler<TDeps> {
  const secret = options.secret;
  if (typeof secret !== 'string' || secret === '') {
    if (options.production === true) throw new TypeError('captcha: secret is required in production');
    if (options.allowMissingSecretInDev !== true) {
      throw new TypeError('captcha: secret is required (pass allowMissingSecretInDev: true to skip it in local dev only)');
    }
    return (_ctx, next) => next();
  }
  const fetcher: FetchLike = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
  const readToken = options.token ?? defaultToken;
  const methods = new Set((options.methods ?? UNSAFE_METHODS).map((method) => method.toUpperCase()));
  const timeoutMs = optionalNumber('captcha', 'timeoutMs', options.timeoutMs, 10_000);
  const invalid = (): Response => problem(403, 'CAPTCHA_INVALID', 'Captcha verification failed');

  return async (ctx, next) => {
    if (!methods.has(ctx.req.method.toUpperCase())) return next();
    const token = readToken(ctx);
    if (token === undefined || token === '' || token.length > MAX_TOKEN) return invalid();

    const form = new URLSearchParams({ secret, response: token });
    const ip = getClientIp(ctx);
    if (ip !== undefined) form.set('remoteip', ip);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let result: Siteverify;
    try {
      const response = await fetcher(SITEVERIFY, { method: 'POST', body: form, signal: controller.signal });
      if (!response.ok) return problem(503, 'CAPTCHA_UNAVAILABLE', 'Captcha verification unavailable');
      result = (await response.json()) as Siteverify;
    } catch {
      return problem(503, 'CAPTCHA_UNAVAILABLE', 'Captcha verification unavailable');
    } finally {
      clearTimeout(timer);
    }
    if (result.success !== true) return invalid();
    if (options.hostname !== undefined && result.hostname !== options.hostname) return invalid();
    if (options.action !== undefined && result.action !== options.action) return invalid();
    return next();
  };
}
