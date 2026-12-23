import type { HTTPMethod } from './types.js';

/**
 * `pathname` of an already-serialized absolute URL (`Request.url` is always
 * normalized by the URL parser), without allocating a `URL` per request.
 */
export function pathnameOf(url: string): string {
  // A path-only URL (Bun passes one when the Host header is missing) has no authority: `//x` is a path.
  if (url[0] === '/') return new URL('.' + url, 'http://route').pathname;
  const scheme = url.indexOf('://');
  // The path begins at the first `/` after the authority; a `?` or `#` first means there is none.
  let start = -1;
  if (scheme !== -1) {
    for (let index = scheme + 3; index < url.length; index += 1) {
      const code = url.charCodeAt(index);
      if (code === 47) {
        start = index;
        break;
      }
      if (code === 63 || code === 35) break;
    }
  }
  if (start === -1) {
    // A relative URL (a driver's RequestLike with only a path) resolves against a dummy origin, as `parseQuery` reads it.
    try { return new URL(url, 'http://route').pathname; } catch { return '/'; }
  }
  let end = start;
  while (end < url.length && url.charCodeAt(end) !== 63 && url.charCodeAt(end) !== 35) end += 1;
  return url.slice(start, end);
}

/**
 * Error body of the engine: `{ code, message, details }`, or with `problem`
 * (`createApp({ errorFormat: 'problem' })`) an RFC 9457 problem.
 */
export function errorResponse(
  problem: boolean,
  status: number,
  code: string,
  message: string,
  init?: HeadersInit,
  details?: unknown,
): Response {
  const headers = new Headers(init);
  if (!headers.has('content-type')) headers.set('content-type', `application/${problem ? 'problem+' : ''}json; charset=utf-8`);
  // JSON.stringify leaves out an undefined `details`.
  return new Response(JSON.stringify(problem ? { status, title: message, code, details } : { code, message, details }), { status, headers });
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

export function internalErrorResponse(error: unknown, exposeErrors: boolean, problem: boolean): Response {
  const message =
    exposeErrors && error instanceof Error ? error.message : 'Internal Server Error';
  return errorResponse(problem, 500, 'INTERNAL_ERROR', message);
}

export function finalize(method: string, response: Response): Response {
  if (method !== 'HEAD') return response;

  // The body is dropped, so cancel it: a streamed body would otherwise keep its source open.
  response.body?.cancel().catch(() => undefined);
  return new Response(null, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
}

