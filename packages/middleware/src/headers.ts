/**
 * Internal helpers shared by the middlewares (not exported from the package).
 */

/** Appends `values` to a comma-separated `vary` list, skipping duplicates (case-insensitive). */
export function mergeVary(current: string | null, values: readonly string[]): string {
  const parts = current === null || current.trim() === '' ? [] : current.split(',').map((part) => part.trim());
  // `Vary: *` already varies on everything: it absorbs the other names instead of sitting beside them.
  if (parts.includes('*') || values.some((value) => value.trim() === '*')) return '*';
  const seen = new Set(parts.map((part) => part.toLowerCase()));
  for (const value of values) {
    const key = value.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      parts.push(value);
    }
  }
  return parts.join(', ');
}

/** Header names (lowercase) with the value to set; `vary` entries are merged instead of replaced. */
export type HeaderEntries = ReadonlyArray<readonly [name: string, value: string]>;

function writeHeaders(headers: Headers, entries: HeaderEntries, overwrite: boolean): void {
  for (const [name, value] of entries) {
    if (name === 'vary') {
      const merged = mergeVary(headers.get('vary'), value.split(',').map((part) => part.trim()));
      if (merged !== headers.get('vary')) headers.set('vary', merged);
    } else if (overwrite || !headers.has(name)) {
      if (headers.get(name) !== value) headers.set(name, value);
    }
  }
}

/**
 * Applies `entries` to `response`. Mutates its headers when allowed; when the
 * headers are immutable (e.g. a `fetch()` result) a copy sharing the body is
 * returned instead. `overwrite: false` keeps values the app already set.
 */
export function applyHeaders(response: Response, entries: HeaderEntries, overwrite: boolean): Response {
  // A network-error response (`Response.error()`, status 0) cannot be rebuilt: it is returned as is.
  if (entries.length === 0 || response.status === 0) return response;
  try {
    writeHeaders(response.headers, entries, overwrite);
    return response;
  } catch {
    const copy = new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: new Headers(response.headers),
    });
    writeHeaders(copy.headers, entries, overwrite);
    return copy;
  }
}

/** Set by `@tupik/core` on the contexts of an app created with `errorFormat: 'problem'`. */
const PROBLEM_ERRORS = Symbol.for('tupik.problemErrors');

/**
 * JSON error response used by the middlewares that short-circuit: `{ code, message }`, or an RFC 9457 problem when
 * the app asks for that format.
 */
export function jsonError(ctx: object, status: number, code: string, message: string, headers: HeaderEntries): Response {
  if ((ctx as { [PROBLEM_ERRORS]?: unknown })[PROBLEM_ERRORS] === true) return problem(status, code, message, headers);
  const out = new Headers({ 'content-type': 'application/json; charset=utf-8' });
  for (const [name, value] of headers) out.set(name, value);
  return new Response(JSON.stringify({ code, message }), { status, headers: out });
}

/**
 * RFC 9457 problem response (`application/problem+json`) with the machine
 * code as an extension member, e.g. `{ type, title, status, code }`.
 */
export function problem(status: number, code: string, title: string, headers: HeaderEntries = []): Response {
  const out = new Headers({ 'content-type': 'application/problem+json; charset=utf-8' });
  for (const [name, value] of headers) out.set(name, value);
  const type = 'https://tupik.org/problems/' + code.toLowerCase().replace(/_/g, '-');
  return new Response(JSON.stringify({ type, title, status, code }), { status, headers: out });
}

/**
 * Appends one `Set-Cookie` value. Response headers are mutable in most
 * runtimes; when they are not (for example a `fetch()` Response), the response
 * is copied first. `Headers.append` keeps every cookie already present.
 */
export function appendSetCookie(response: Response, value: string): Response {
  // A network-error response cannot be reconstructed around its body.
  if (response.status === 0) return response;
  // No cookie yet: `applyHeaders` also copies immutable responses.
  if (!response.headers.has('set-cookie')) {
    return applyHeaders(response, [['set-cookie', value]], true);
  }
  try {
    response.headers.append('set-cookie', value);
    return response;
  } catch {
    // Immutable headers with cookies already present: copy once, then append
    // so the existing Set-Cookie values are preserved.
    const copy = new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: new Headers(response.headers),
    });
    copy.headers.append('set-cookie', value);
    return copy;
  }
}

/**
 * Writes `cookies` on the final response of a middleware: on the returned
 * `Response`, or on `ctx.resHeaders` when the pipeline returned nothing (the
 * engine then builds the response from them).
 */
export function writeSetCookies(
  response: Response | void,
  resHeaders: Headers,
  cookies: readonly string[],
): Response | void {
  let out = response;
  for (const value of cookies) {
    if (out === undefined) resHeaders.append('set-cookie', value);
    else out = appendSetCookie(out, value);
  }
  return out;
}

/**
 * `applyHeaders` for a middleware result: decorates the returned `Response`,
 * or `resHeaders` when the pipeline returned nothing (the engine then builds
 * the response from them).
 */
export function decorate(response: Response | void, resHeaders: Headers, entries: HeaderEntries, overwrite: boolean): Response | void {
  if (response !== undefined) return applyHeaders(response, entries, overwrite);
  writeHeaders(resHeaders, entries, overwrite);
  return undefined;
}

/** Context surface the getters need: works with any route's typed `ctx`. */
export interface StoreHolder {
  readonly rawStore: Map<string, unknown>;
}

/** Shared value-or-function option resolved per request. */
export type Awaitable<T> = T | Promise<T>;
