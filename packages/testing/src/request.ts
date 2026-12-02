import type { InjectOptions } from './types.js';

const JSON_TYPE = 'application/json';
const TEXT_TYPE = 'text/plain; charset=utf-8';

/** Builds the Web Standards `Request` for one `inject` call. */
export function buildRequest(baseUrl: string, options: InjectOptions): Request {
  const method = (options.method ?? 'GET').toUpperCase();
  const url = buildUrl(baseUrl, options.path, options.query);
  const headers = new Headers(options.headers);

  if (options.cookies !== undefined) {
    // Escape cookie values so they cannot break out of `k=v` structure or
    // inject extra pairs/attributes with `;`, `=`, `,`, spaces, etc.
    const pairs = Object.entries(options.cookies).map(([key, value]) => key + '=' + encodeURIComponent(value));
    if (pairs.length > 0) {
      const existing = headers.get('cookie');
      headers.set('cookie', (existing === null || existing === '' ? '' : existing + '; ') + pairs.join('; '));
    }
  }

  const init: RequestInit = { method, headers };
  if (method !== 'GET' && method !== 'HEAD' && options.body !== undefined && options.body !== null) {
    init.body = encodeBody(options.body, headers);
  }
  return new Request(url, init);
}

function buildUrl(baseUrl: string, path: string, query: InjectOptions['query']): string {
  const url = baseUrl + (path.startsWith('/') ? path : '/' + path);
  if (query === undefined) return url;

  const entries = Object.entries(query).filter(
    (entry): entry is [string, string | number | boolean] => entry[1] !== undefined,
  );
  if (entries.length === 0) return url;

  const parsed = new URL(url);
  for (const [key, value] of entries) parsed.searchParams.set(key, String(value));
  return parsed.href;
}

/** Encodes `body` and sets a default content-type (never overriding an explicit one). */
function encodeBody(body: unknown, headers: Headers): BodyInit {
  if (typeof body === 'string') {
    if (!headers.has('content-type')) headers.set('content-type', TEXT_TYPE);
    return body;
  }
  if (body instanceof ArrayBuffer) return body;
  if (ArrayBuffer.isView(body)) {
    // Copy into an ArrayBuffer-backed view: `BodyInit` rejects shared buffers.
    const copy = new Uint8Array(body.byteLength);
    copy.set(new Uint8Array(body.buffer, body.byteOffset, body.byteLength));
    return copy;
  }
  if (body instanceof Blob || body instanceof FormData || body instanceof URLSearchParams) return body;

  if (!headers.has('content-type')) headers.set('content-type', JSON_TYPE);
  return JSON.stringify(body);
}
