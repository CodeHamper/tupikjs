import type { MiddlewareHandler, TupikContext } from '@tupik/core';
import { mergeVary } from './headers.js';
import { optionalNumber } from './numeric-options.js';

export type CompressEncoding = 'gzip' | 'deflate';

export interface CompressOptions<TDeps extends Record<string, unknown> = Record<string, unknown>> {
  /** Minimum `content-length` in bytes. Default 1024. Bodies without `content-length` are not measured. */
  threshold?: number;
  /** Supported encodings, in server preference order. Default `['gzip', 'deflate']`. */
  encodings?: readonly CompressEncoding[];
  /**
   * Return `false` to send a response uncompressed (for example pages that
   * mix a secret, like a CSRF token, with attacker-reflected input: BREACH).
   * Runs only for responses that would otherwise be compressed.
   */
  filter?: (ctx: TupikContext<TDeps, Record<string, unknown>>, response: Response) => boolean;
}

/** Media and archives that are already compressed: gzip gains nothing and costs CPU. `image/svg+xml` is text. */
const PRECOMPRESSED = /^(?:image\/(?!svg\+xml)|audio\/|video\/|font\/woff2?|application\/(?:zip|gzip|x-gzip|zstd|x-7z-compressed|x-rar-compressed|x-bzip2|pdf)\b)/i;

const TEXTUAL = /^(?:text\/|application\/(?:[\w.+-]*\+)?(?:json|xml|javascript|ecmascript)|application\/x-www-form-urlencoded|image\/svg\+xml)/i;

/** Parses `accept-encoding` into `name → q` (lowercase names, `*` included). */
function parseAcceptEncoding(header: string): Map<string, number> {
  const accepted = new Map<string, number>();
  for (const part of header.split(',')) {
    const [rawName, ...params] = part.split(';');
    const name = rawName?.trim().toLowerCase();
    if (name === undefined || name === '') continue;
    let q = 1;
    for (const param of params) {
      const [key, value] = param.split('=');
      if (key?.trim().toLowerCase() === 'q' && value !== undefined) {
        const parsed = Number(value.trim());
        q = Number.isFinite(parsed) ? parsed : 0;
      }
    }
    accepted.set(name, q);
  }
  return accepted;
}

function negotiate(header: string | null, encodings: readonly CompressEncoding[]): CompressEncoding | undefined {
  if (header === null || header.trim() === '') return undefined;
  const accepted = parseAcceptEncoding(header);
  const wildcard = accepted.get('*');
  for (const encoding of encodings) {
    const q = accepted.get(encoding) ?? wildcard;
    if (q !== undefined && q > 0) return encoding;
  }
  return undefined;
}

function compressible(response: Response): boolean {
  if (response.body === null) return false;
  const status = response.status;
  if (status < 200 || status === 204 || status === 205 || status === 206 || status === 304) return false;
  const headers = response.headers;
  if (headers.has('content-encoding')) return false;
  if (/\bno-transform\b/i.test(headers.get('cache-control') ?? '')) return false;
  const type = headers.get('content-type') ?? '';
  return !/^text\/event-stream/i.test(type) && !PRECOMPRESSED.test(type);
}

function compressedResponse(response: Response, body: BodyInit, encoding: CompressEncoding): Response {
  const stream = new Response(body).body;
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  headers.set('content-encoding', encoding);
  headers.set('vary', mergeVary(headers.get('vary'), ['accept-encoding']));
  const etag = headers.get('etag');
  if (etag !== null && !etag.startsWith('W/')) headers.set('etag', 'W/' + etag);
  const compressed = stream === null ? null : stream.pipeThrough(new CompressionStream(encoding));
  return new Response(compressed, { status: response.status, statusText: response.statusText, headers });
}

/**
 * Response compression via the standard `CompressionStream`, always as a
 * stream (nothing is buffered or awaited). Compresses when the client accepts
 * a supported encoding, `filter` allows it and either `content-length` is at
 * least `threshold` bytes or, without `content-length`, the content type is
 * textual. Anything else (small, unknown-length binary, images except SVG,
 * audio, video, fonts, archives, PDF, 204/304, already encoded, SSE,
 * `cache-control: no-transform`, HEAD) is returned untouched.
 */
export function compress<TDeps extends Record<string, unknown> = Record<string, unknown>>(
  options: CompressOptions<TDeps> = {},
): MiddlewareHandler<TDeps> {
  const threshold = optionalNumber('compress', 'threshold', options.threshold, 1024);
  const encodings = options.encodings ?? ['gzip', 'deflate'];
  const filter = options.filter;

  return async (ctx, next) => {
    const response = await next();
    if (response === undefined || ctx.req.method.toUpperCase() === 'HEAD') return response;
    const encoding = negotiate(ctx.req.headers.get('accept-encoding'), encodings);
    if (encoding === undefined || !compressible(response)) return response;

    const declared = response.headers.get('content-length');
    if (declared !== null && declared.trim() !== '') {
      const length = Number(declared);
      if (!Number.isFinite(length) || length < threshold) return response;
    } else if (!TEXTUAL.test(response.headers.get('content-type') ?? '')) {
      // Unknown length: textual bodies are compressed as they stream; others pass through.
      return response;
    }
    if (response.body === null || (filter !== undefined && !filter(ctx, response))) return response;
    return compressedResponse(response, response.body, encoding);
  };
}
