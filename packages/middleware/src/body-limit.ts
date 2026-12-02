import type { MiddlewareHandler } from '@tupik/core';
import { readRawBody } from './body.js';
import { problem } from './headers.js';

export interface BodyLimitOptions {
  /** Largest accepted request body, in bytes. */
  maxBytes: number;
}

/**
 * Rejects request bodies larger than `maxBytes` with `413 PAYLOAD_TOO_LARGE`
 * (RFC 9457), first by `content-length`, then by counting the bytes actually
 * streamed (a missing or lying length cannot bypass it). The same code runs
 * on Node, Bun and Workers. The body is read from a clone: the handler still
 * reads `ctx.req`, and `getRawBody(ctx)` returns the bytes.
 */
export function bodyLimit<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: BodyLimitOptions,
): MiddlewareHandler<TDeps> {
  const maxBytes = options?.maxBytes;
  if (typeof maxBytes !== 'number' || !Number.isSafeInteger(maxBytes) || maxBytes < 0) {
    throw new TypeError('bodyLimit: maxBytes must be an integer >= 0');
  }
  return async (ctx, next) => {
    if (ctx.req.body === null) return next();
    if ((await readRawBody(ctx, maxBytes)) === undefined) {
      return problem(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
    }
    return next();
  };
}
