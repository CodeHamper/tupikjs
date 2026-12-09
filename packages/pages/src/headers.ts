import type { StaticFile } from './prerender.js';

/** One validated response header from the `headers` option. */
export interface Header {
  readonly name: string;
  readonly value: string;
}

/** An HTTP token: the characters a header name may use (RFC 9110). */
const TOKEN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/;
/** Tab, printable ASCII and Latin-1: what `Headers` accepts, and nothing that could start a new header line. */
const FIELD_VALUE = /^[\t\x20-\x7e\x80-\xff]*$/;

/**
 * Validates the `headers` option and returns it in declaration order. A name is an HTTP token; a value is text without
 * CR, LF or other control characters (a value that breaks the line would inject a header into `_headers`).
 */
export function validateHeaders(headers: Readonly<Record<string, string>>): Header[] {
  return Object.entries(headers).map(([name, value]) => {
    if (!TOKEN.test(name)) throw new Error(`pages: header name "${name}" must be a non-empty HTTP token, such as "Content-Security-Policy"`);
    if (typeof value !== 'string' || !FIELD_VALUE.test(value)) {
      throw new Error(`pages: header "${name}" must be a string without line breaks or control characters`);
    }
    return { name, value };
  });
}

/** The response with `defaults` added for each header it does not set itself: a page or action header always wins. */
export function withDefaultHeaders(response: Response, defaults: readonly Header[]): Response {
  const missing = defaults.filter(({ name }) => !response.headers.has(name));
  if (missing.length === 0) return response;
  // A copy: a loader can return a Response whose headers are immutable (from `fetch`), and `set` would throw.
  const headers = new Headers(response.headers);
  for (const { name, value } of missing) headers.set(name, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

/** The `_headers` file served by Cloudflare Pages, Workers Assets and Netlify: one `/*` block with every header. */
export function headersFile(headers: readonly Header[]): StaticFile {
  const lines = headers.map(({ name, value }) => `  ${name}: ${value}`).join('\n');
  return { path: '/_headers', file: '_headers', body: `/*\n${lines}\n`, contentType: 'text/plain; charset=utf-8' };
}

/** True for an HTML document: the responses that also get the document-only headers (`Speculation-Rules`). */
export function isHtmlResponse(response: Response): boolean {
  return (response.headers.get('content-type') ?? '').includes('text/html');
}
