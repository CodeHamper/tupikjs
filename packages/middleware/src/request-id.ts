import type { MiddlewareHandler } from '@tupik/core';
import { applyHeaders } from './headers.js';
import type { HeaderEntries } from './headers.js';

export interface RequestIdOptions {
  /** Header read (when trusted) and written. Default `x-request-id`. */
  header?: string;
  /** Produces a new id. Default `globalThis.crypto.randomUUID()`. */
  generator?: () => string;
  /** Reuse a valid incoming header value instead of generating one. Default `false`. */
  trustIncoming?: boolean;
  /** Write the id to the response header. Default `true`. */
  expose?: boolean;
}

/** RFC 9110 token: every valid HTTP field name, with no whitespace or separators. */
const HEADER_NAME = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;
/** Values safe to reflect and log: bounded, no whitespace, no header-breaking characters. */
const SAFE_ID = /^[A-Za-z0-9._~-]{1,128}$/;
const DEFAULT_HEADER = 'x-request-id';

function randomId(): string {
  return globalThis.crypto.randomUUID();
}

/** Use a safe incoming id; otherwise a safe generated id; otherwise a UUID. */
function resolveId(incoming: string | null, generator: () => string): string {
  if (incoming !== null && SAFE_ID.test(incoming)) return incoming;
  const generated = generator();
  return typeof generated === 'string' && SAFE_ID.test(generated) ? generated : randomId();
}

/**
 * Propagates one request id: it is always stored at
 * `ctx.rawStore.get('requestId')` and, unless `expose` is false, echoed on the
 * configured response header. An incoming value is only reused when
 * `trustIncoming` is on and it matches `^[A-Za-z0-9._~-]{1,128}$`;
 * anything else is replaced by a generated id.
 */
export function requestId<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: RequestIdOptions = {},
): MiddlewareHandler<TDeps> {
  const header = options.header ?? DEFAULT_HEADER;
  if (typeof header !== 'string' || !HEADER_NAME.test(header)) {
    throw new TypeError('requestId: header must be a valid HTTP header name');
  }
  const generator = options.generator ?? randomId;
  if (typeof generator !== 'function') {
    throw new TypeError('requestId: generator must be a function');
  }
  const trustIncoming = options.trustIncoming === true;
  const expose = options.expose !== false;

  return async (ctx, next) => {
    const incoming = trustIncoming ? ctx.req.headers.get(header) : null;
    const id = resolveId(incoming, generator);
    ctx.rawStore.set('requestId', id);
    if (expose) ctx.header(header, id);

    const response = await next();
    if (response === undefined || !expose) return response;
    // A network-error response (status 0) cannot be reconstructed around its
    // body, and its headers are immutable: leave it untouched.
    if (response.status === 0) return response;

    const entries: HeaderEntries = [[header, id]];
    return applyHeaders(response, entries, true);
  };
}
