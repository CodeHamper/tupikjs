import type { HTTPMethod } from './types.js';

/**
 * `pathname` of an already-serialized absolute URL (`Request.url` is always
 * normalized by the URL parser), without allocating a `URL` per request.
 */
export function pathnameOf(url: string): string {
  const scheme = url.indexOf('://');
  const start = scheme === -1 ? -1 : url.indexOf('/', scheme + 3);
  if (start === -1) {
    try { return new URL(url).pathname; } catch { return '/'; }
  }
  let end = url.length;
  const query = url.indexOf('?', start);
  if (query !== -1) end = query;
  const hash = url.indexOf('#', start);
  if (hash !== -1 && hash < end) end = hash;
  return url.slice(start, end);
}

export function jsonError(status: number, code: string, message: string, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ code, message }), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers },
  });
}

const ALLOW_ORDER: readonly HTTPMethod[] = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'];

/** `Allow` value: the matching methods, HEAD with GET, and the automatic OPTIONS. */
export function allowHeader(methods: readonly HTTPMethod[]): string {
  const allowed = new Set<HTTPMethod>(methods);
  if (allowed.has('GET')) allowed.add('HEAD');
  allowed.add('OPTIONS');
  return ALLOW_ORDER.filter((method) => allowed.has(method)).join(', ');
}

/** Characters the URL parser keeps as-is in a path (no percent-encoding). */
const PLAIN_ROUTE = /^[A-Za-z0-9\-._~!$&'()*+,;=:@%/]*$/;

/**
 * Route path as it appears in `Request.url` (e.g. `/café` → `/caf%C3%A9`), so
 * static segments with non-ASCII characters match. Invalid paths are left for
 * the router to reject.
 */
export function encodeRoutePath(path: string): string {
  if (PLAIN_ROUTE.test(path) || !path.startsWith('/') || /[?#\\]/.test(path)) return path;
  return new URL(path, 'http://route').pathname;
}

export function internalErrorResponse(error: unknown, exposeErrors: boolean): Response {
  const message =
    exposeErrors && error instanceof Error ? error.message : 'Internal Server Error';
  return jsonError(500, 'INTERNAL_ERROR', message);
}

export function finalize(method: string, response: Response): Response {
  if (method !== 'HEAD') return response;

  return new Response(null, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

