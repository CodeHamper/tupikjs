import type { MiddlewareHandler } from '@tupik/core';
import { sha256 } from './crypto.js';
import { applyHeaders } from './headers.js';
import { base64UrlEncode } from './jwt.js';

export interface EtagOptions {
  /** `W/"..."` (default, byte-equivalent content may differ in encoding) or a strong `"..."`. */
  weak?: boolean;
}

/** Headers a 304 must repeat (RFC 9110 §15.4.5). */
const KEPT_ON_304 = ['cache-control', 'content-location', 'date', 'etag', 'expires', 'vary'] as const;

function opaque(tag: string): string {
  return tag.startsWith('W/') ? tag.slice(2) : tag;
}

/** Weak comparison (RFC 9110 §13.1.2): `If-None-Match` ignores the `W/` flag. */
function matches(header: string | null, tag: string): boolean {
  if (header === null) return false;
  if (header.trim() === '*') return true;
  const wanted = opaque(tag);
  return header.split(',').some((candidate) => opaque(candidate.trim()) === wanted);
}

function notModified(response: Response): Response {
  const headers = new Headers();
  for (const name of KEPT_ON_304) {
    const value = response.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  response.body?.cancel().catch(() => undefined);
  return new Response(null, { status: 304, headers });
}

/**
 * Adds an `ETag` (SHA-256 of the body, weak by default) to `200` responses of
 * `GET`/`HEAD` and answers `304 Not Modified` when `If-None-Match` matches.
 * A tag the handler already set is used as is. The body is buffered to hash
 * it, so event streams are skipped; prefer handler-made tags (a version
 * column) for large bodies.
 */
export function etag<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: EtagOptions = {},
): MiddlewareHandler<TDeps> {
  const weak = options.weak !== false;

  return async (ctx, next) => {
    const response = await next();
    const method = ctx.req.method.toUpperCase();
    if (response === undefined || response.status !== 200 || (method !== 'GET' && method !== 'HEAD')) return response;
    if ((response.headers.get('content-type') ?? '').includes('text/event-stream')) return response;

    let tag = response.headers.get('etag');
    let out = response;
    if (tag === null) {
      if (response.body === null) return response;
      const digest = await sha256(new Uint8Array(await response.clone().arrayBuffer()));
      tag = (weak ? 'W/"' : '"') + base64UrlEncode(digest.subarray(0, 16)) + '"';
      out = applyHeaders(response, [['etag', tag]], true);
    }
    return matches(ctx.req.headers.get('if-none-match'), tag) ? notModified(out) : out;
  };
}
