import { HttpError } from '@tupik/core';
import type { MiddlewareHandler } from '@tupik/core';
import { DEFAULT_REDACT_KEYS, IP_LOG_KEYS, maskIp } from '@tupik/infra';
import { getClientIp } from './client-ip.js';
import { isSensitiveHeader } from './header-redaction.js';

const IP_HEADERS: ReadonlySet<string> = new Set(IP_LOG_KEYS);

/** How much of a thrown error is logged. */
export type ErrorDetail = 'name' | 'message' | 'stack';

export interface LoggerOptions {
  /** Receives one JSON line per request. Default `console.log`. */
  sink?: (line: string) => void;
  /** Adds the request headers (credentials redacted, IPs masked) to each line. Default `false`. */
  includeHeaders?: boolean;
  /**
   * Extra header names redacted, added to the defaults (`authorization`,
   * `proxy-authorization`, `cookie`, `set-cookie`, `x-csrf-token`,
   * `x-api-key`, `x-auth-token`, `password`, `senha`, `token`, `secret`, `cpf`).
   * Any header whose name contains `auth`, `token`, `secret`, `signature`,
   * `passw`, `session`, `api-key`, `cookie`, `csrf` or `xsrf` is redacted too.
   */
  redact?: readonly string[];
  /**
   * Masks `cf-connecting-ip`, `x-forwarded-for`, `x-real-ip` and the `ip`
   * field (IPv4 `/24`, IPv6 `/48`). Default `true`.
   */
  maskIp?: boolean;
  /**
   * `'name'` logs only the error class, `'message'` (default) adds the
   * message, `'stack'` also adds the stack (use only outside production:
   * stacks reveal paths and code).
   */
  errorDetail?: ErrorDetail;
}

export interface LogEntry {
  level: 'info' | 'error';
  method: string;
  path: string;
  status: number;
  durationMs: number;
  ua?: string;
  /** Client IP from `clientIp()` (masked unless `maskIp: false`). */
  ip?: string;
  error?: string;
  stack?: string;
  headers?: Record<string, string>;
}

/** Pathname of an absolute request URL without allocating a `URL`. */
function pathOf(url: string): string {
  const scheme = url.indexOf('://');
  const start = scheme === -1 ? 0 : url.indexOf('/', scheme + 3);
  if (start === -1) return '/';
  const query = url.indexOf('?', start);
  const hash = url.indexOf('#', start);
  let end = url.length;
  if (query !== -1) end = query;
  if (hash !== -1 && hash < end) end = hash;
  return url.slice(start, end);
}

/** Status of a thrown error: an `HttpError` carries its own (a 404 is not a 500); anything else is a 500. */
function failureStatus(failure: { error: unknown } | undefined): number | undefined {
  if (failure === undefined) return undefined;
  return failure.error instanceof HttpError ? failure.error.status : 500;
}

/**
 * Structured access log: one JSON line per request, emitted after the
 * pipeline settles. It never alters the response and never throws on its own
 * (a failing sink is ignored); a handler error is logged at `error` level
 * with status 500 and then rethrown to the app's error handling.
 */
export function logger<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: LoggerOptions = {},
): MiddlewareHandler<TDeps> {
  const sink = options.sink ?? ((line: string) => console.log(line));
  const includeHeaders = options.includeHeaders === true;
  const redacted = new Set([...DEFAULT_REDACT_KEYS, ...(options.redact ?? [])].map((key) => key.toLowerCase()));
  const masksIp = options.maskIp !== false;
  const errorDetail = options.errorDetail ?? 'message';

  return async (ctx, next) => {
    const start = performance.now();
    let response: Response | void = undefined;
    let failure: { error: unknown } | undefined;
    try {
      response = await next();
      return response;
    } catch (error) {
      failure = { error };
      throw error;
    } finally {
      try {
        const req = ctx.req;
        const entry: LogEntry = {
          level: failure === undefined ? 'info' : 'error',
          method: req.method,
          path: pathOf(req.url),
          status: failureStatus(failure) ?? (response === undefined ? 204 : response.status),
          durationMs: Math.round((performance.now() - start) * 1000) / 1000,
        };
        const ua = req.headers.get('user-agent');
        if (ua !== null) entry.ua = ua;
        const ip = getClientIp(ctx);
        if (ip !== undefined) entry.ip = masksIp ? maskIp(ip) : ip;
        if (failure !== undefined) {
          const error = failure.error;
          if (!(error instanceof Error)) entry.error = errorDetail === 'name' ? 'non-error' : String(error);
          else {
            entry.error = errorDetail === 'name' ? error.name : error.message;
            if (errorDetail === 'stack' && error.stack !== undefined) entry.stack = error.stack;
          }
        }
        if (includeHeaders) {
          const headers: Record<string, string> = {};
          req.headers.forEach((value, key) => {
            if (isSensitiveHeader(key, redacted)) headers[key] = '[redacted]';
            else headers[key] = masksIp && IP_HEADERS.has(key) ? maskIp(value) : value;
          });
          entry.headers = headers;
        }
        sink(JSON.stringify(entry));
      } catch {
        // Logging must never break a request.
      }
    }
  };
}
