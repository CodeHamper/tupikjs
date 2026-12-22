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

/** The headers one path pattern of a `_headers` file sets, in file order. */
export interface HeaderRule {
  readonly pattern: string;
  readonly headers: readonly Header[];
}

/**
 * Reads the rules of a `_headers` file the way the static build writes it: a path line (`/*`, `/assets/*`, `/about`)
 * and the indented `Name: value` lines under it. Lines this reader does not understand (comments, `! Name` removals,
 * a name or value that is not valid) are skipped, so a file the host accepts never stops the server. Patterns with a
 * placeholder (`/:id`) or a `*` in the middle are kept out: `headersFor` never matches them.
 */
export function parseHeadersFile(text: string): HeaderRule[] {
  const rules: { pattern: string; headers: Header[] }[] = [];
  let current: { pattern: string; headers: Header[] } | undefined;
  for (const line of text.split(/\r?\n/)) {
    if (line.trim() === '' || line.trimStart().startsWith('#')) continue;
    if (/^\s/.test(line)) {
      const header = headerLine(line);
      if (header !== undefined) current?.headers.push(header);
    } else {
      current = { pattern: line.trim(), headers: [] };
      rules.push(current);
    }
  }
  return rules;
}

function headerLine(line: string): Header | undefined {
  const match = /^\s+([^:]+):(.*)$/.exec(line);
  if (match === null) return undefined;
  const name = (match[1] ?? '').trim();
  const value = (match[2] ?? '').trim();
  if (!TOKEN.test(name) || !FIELD_VALUE.test(value)) return undefined;
  return { name, value };
}

/** True when a `_headers` path pattern covers `pathname`: `/*`, a prefix ending in `/*`, or the exact path. */
function matchesPattern(pattern: string, pathname: string): boolean {
  if (pattern.endsWith('/*')) {
    const stem = pattern.slice(0, -1);
    return stem.startsWith('/') && !/[*:]/.test(stem) && pathname.startsWith(stem);
  }
  return pattern.startsWith('/') && !/[*:]/.test(pattern) && pattern === pathname;
}

/** The headers of every rule whose pattern covers `pathname`, in file order. A later rule may set a name again. */
export function headersFor(rules: readonly HeaderRule[], pathname: string): Header[] {
  return rules.filter(({ pattern }) => matchesPattern(pattern, pathname)).flatMap(({ headers }) => headers);
}
