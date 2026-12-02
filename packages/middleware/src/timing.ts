import type { MiddlewareHandler } from '@tupik/core';
import { applyHeaders } from './headers.js';
import type { HeaderEntries } from './headers.js';

export interface TimingOptions {
  /** Server-Timing metric name. Default `app`. */
  metric?: string;
  /** Response header that receives the entry. Default `server-timing`. */
  header?: string;
  /** Optional human-readable description appended as `desc="..."`. */
  description?: string;
}

/** RFC 9110 token: a valid metric or header name, with no whitespace or separators. */
const TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
const DEFAULT_METRIC = 'app';
const DEFAULT_HEADER = 'server-timing';

function readName(value: string | undefined, fallback: string, option: string): string {
  const resolved = value === undefined ? fallback : value;
  if (typeof resolved !== 'string' || !TOKEN.test(resolved)) {
    throw new TypeError(`timing: ${option} must be a non-empty HTTP token`);
  }
  return resolved;
}

/**
 * C0 control characters except HTAB, plus DEL. A quoted-string allows HTAB and
 * SP, but raw control characters break a header value.
 */
const CONTROL = /[\u0000-\u0008\u000A-\u001F\u007F]/;

/** Escape a quoted-string body: backslashes first, then double quotes. */
function escapeDescription(description: string): string {
  return description.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

/** Appends one entry to a header value, keeping the existing value. */
function withEntry(current: string | null, entry: string): string {
  return current === null || current === '' ? entry : `${current}, ${entry}`;
}

/**
 * Adds one Server-Timing entry around the matched route: `metric;dur=<ms>`,
 * plus `;desc="..."` when a description is configured. The duration is
 * measured with `performance.now()` from before `next()` until it settles and
 * is written with one decimal. An existing value for the same header is
 * preserved by appending a comma-separated entry. A thrown handler error never
 * reaches this middleware's response path, so the engine's error response
 * carries no timing entry.
 */
export function timing<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: TimingOptions = {},
): MiddlewareHandler<TDeps> {
  const metric = readName(options.metric, DEFAULT_METRIC, 'metric');
  const header = readName(options.header, DEFAULT_HEADER, 'header');
  const description = options.description;
  if (description !== undefined && typeof description !== 'string') {
    throw new TypeError('timing: description must be a string');
  }
  if (description !== undefined && CONTROL.test(description)) {
    throw new TypeError('timing: description must not contain control characters');
  }
  const suffix = description === undefined ? '' : `;desc="${escapeDescription(description)}"`;

  return async (ctx, next) => {
    const start = performance.now();
    const response = await next();
    const entry = `${metric};dur=${(performance.now() - start).toFixed(1)}${suffix}`;

    if (response === undefined) {
      ctx.resHeaders.set(header, withEntry(ctx.resHeaders.get(header), entry));
      return response;
    }
    // A network-error response (status 0) has immutable headers and cannot be
    // reconstructed around its body: leave it untouched.
    if (response.status === 0) return response;

    const entries: HeaderEntries = [[header, withEntry(response.headers.get(header), entry)]];
    return applyHeaders(response, entries, true);
  };
}
