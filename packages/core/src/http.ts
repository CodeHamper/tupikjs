import type { HTTPMethod } from './types.js';

/**
 * `pathname` of an already-serialized absolute URL (`Request.url` is always
 * normalized by the URL parser), without allocating a `URL` per request.
 * Escapes of unreserved characters are decoded (RFC 3986 §6.2.2.2: `/res%75mo`
 * is `/resumo`), so the router, `matches` and `Allow` see one path; `%2F`, `%25`,
 * `%20` and UTF-8 stay encoded, so no escape becomes a separator.
 */
export function pathnameOf(url: string): string {
  // Unreserved escapes never decode to `/`, `?` or `#`, so the URL keeps its structure. None within two characters
  // after a `%` (malformed only): a decoded hex digit there would form a new escape (`%7%35` must not become `%75`).
  if (url.includes('%')) url = url.replace(/(?<!%.?)%(2[de]|3\d|[46][1-9a-f]|[57][\da]|5f|7e)/gi, decodeURIComponent);
  if (url[0] !== '/') {
    const scheme = url.indexOf('://');
    const start = scheme === -1 ? -1 : url.indexOf('/', scheme + 3);
    // Where the path ends: the first `?` or `#`, else the end of the URL.
    const end = url.search(/[?#]|$/);
    // The path begins at the first `/` after the authority; a `?` or `#` first means there is none.
    if (start === -1 || end < start) {
      // A relative URL (a driver's RequestLike with only a path) resolves against a dummy origin, as `parseQuery` reads it.
      try { return new URL(url, 'http://route').pathname; } catch { return '/'; }
    }
    url = url.slice(start, end);
    // A `Request.url` has no dot segment and no `\` left; a RequestLike URL may (`/files/.%2e/x`, `/a\..\b`): resolve
    // it the same way, so no `.` or `..` segment reaches a parameter or a wildcard, and `\` separates as in `/`.
    if (!/\/\.|\\/.test(url)) return url;
  }
  // A path-only URL (Bun passes one when the Host header is missing) has no authority: `//x` is a path.
  return new URL('.' + url, 'http://route').pathname;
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
  return new Response(null, response);
}

