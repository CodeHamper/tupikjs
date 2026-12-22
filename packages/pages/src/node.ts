import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';
import { headersFor, parseHeadersFile, validateHeaders } from './headers.js';
import type { HeaderRule } from './headers.js';

/** Anything that can answer a web `Request` (a Tupik app, or a `withStatic` wrapper). */
export interface FetchHandler {
  fetch(request: Request): Promise<Response>;
}

export interface WithStaticOptions {
  /** Directory to serve files from (the built client folder, e.g. `dist/client`). */
  readonly dir: string;
  /** URL prefix the files live under; the prefix is stripped before mapping to `dir` (default: serve at the root). */
  readonly prefix?: string;
  /**
   * The security headers of the static files, with the names and values of the `headers` option of `createPages`.
   * Default: the `_headers` file the static build wrote in `dir`, so both sides come from one list. Give it to use a
   * list that the build does not see; `{}` sends no header.
   */
  readonly headers?: Readonly<Record<string, string>>;
}

/** Content type by file extension. */
const CONTENT_TYPES: Readonly<Record<string, string>> = {
  '.avif': 'image/avif',
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.htm': 'text/html; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.mp4': 'video/mp4',
  '.otf': 'font/otf',
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webm': 'video/webm',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml; charset=utf-8',
};

/**
 * Serves the built client files from `dir` and falls back to the app for everything else. Only GET and
 * HEAD are served; the path is decoded and must stay under `dir` (`..` segments and NUL bytes are
 * refused). A prerendered page is found under either layout: `/about` serves `about.html` when there is one, else
 * `about/index.html`. Other folders and missing files go to the app. Files under `/assets/` are cached forever,
 * everything else is `no-cache`.
 *
 * Every file answer carries the security headers of the static build: the `headers` option when it is given, else
 * the `_headers` file the build wrote in `dir` (so one `headers` option of `createPages` covers both sides). Each file
 * gets a strong `ETag` (a SHA-256 of its bytes, cached by path, size and modification time), and a request whose
 * `If-None-Match` matches it gets a `304` with no body, for GET and HEAD. The app's own responses are not touched.
 */
export function withStatic(app: FetchHandler, options: WithStaticOptions): FetchHandler {
  const root = resolve(options.dir);
  const prefix = normalizePrefix(options.prefix);
  // Symlinks are resolved before serving: a link inside `dir` that points outside it is not followed.
  let realRoot: Promise<string> | undefined;
  const rules = staticHeaderRules(root, options.headers);
  const digests = new Map<string, { size: number; mtimeMs: number; etag: Promise<string> }>();
  return {
    async fetch(request: Request): Promise<Response> {
      if (request.method !== 'GET' && request.method !== 'HEAD') return app.fetch(request);
      let pathname: string;
      try {
        pathname = new URL(request.url).pathname;
      } catch {
        return app.fetch(request);
      }
      const file = fileUnder(root, pathname, prefix);
      if (file === undefined) return app.fetch(request);
      realRoot ??= realpath(root);
      // A prerendered page is `about.html` (file layout) or `about/index.html` (directory layout). The root is always index.html.
      const found =
        (await servable(file.path, realRoot)) ??
        (file.relative === '' ? undefined : await servable(file.path + '.html', realRoot)) ??
        (await servable(join(file.path, 'index.html'), realRoot));
      if (found === undefined) return app.fetch(request);
      const { real, size, mtimeMs } = found;
      let etag: string;
      try {
        etag = await etagOf(real, size, mtimeMs, digests);
      } catch {
        // The file went away between the check and the read: the app answers, as for a missing file.
        return app.fetch(request);
      }
      // The site headers first; the answers below set their own, which win over a header of the same name.
      const headers = new Headers();
      for (const { name, value } of headersFor(await rules(), pathname)) headers.set(name, value);
      headers.set('etag', etag);
      headers.set('cache-control', pathname.startsWith('/assets/') || file.relative.split('/')[0] === 'assets' ? 'public, max-age=31536000, immutable' : 'no-cache');
      // No content negotiation here, so the answer is the same for every encoding; `Vary` tells a cache in front of it.
      headers.set('vary', 'accept-encoding');
      headers.set('x-content-type-options', 'nosniff');
      if (matchesEtag(request.headers.get('if-none-match'), etag)) return new Response(null, { status: 304, headers });
      headers.set('content-length', String(size));
      headers.set('content-type', CONTENT_TYPES[extname(real).toLowerCase()] ?? 'application/octet-stream');
      if (request.method === 'HEAD') return new Response(null, { headers });
      const body = Readable.toWeb(createReadStream(real)) as ReadableStream<Uint8Array>;
      return new Response(body, { headers });
    },
  };
}

/**
 * The header rules of a static server: the `headers` option, validated now (a bad name or value fails at startup),
 * else the `_headers` file of `root`, read once on the first request. A folder without the file has no rules.
 */
function staticHeaderRules(root: string, headers: Readonly<Record<string, string>> | undefined): () => Promise<readonly HeaderRule[]> {
  if (headers !== undefined) {
    const rules: readonly HeaderRule[] = [{ pattern: '/*', headers: validateHeaders(headers) }];
    return async () => rules;
  }
  let loaded: Promise<readonly HeaderRule[]> | undefined;
  return () => {
    loaded ??= readFile(join(root, '_headers'), 'utf8').then(
      (text) => parseHeadersFile(text),
      (error: unknown) => {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
        throw error;
      },
    );
    return loaded;
  };
}

/**
 * The strong ETag of a file: the SHA-256 of its bytes, cut to 128 bits, in quotes. The digest is kept per path, and
 * recomputed only when the size or the modification time differs from the one it was computed for.
 */
function etagOf(
  real: string,
  size: number,
  mtimeMs: number,
  digests: Map<string, { size: number; mtimeMs: number; etag: Promise<string> }>,
): Promise<string> {
  const known = digests.get(real);
  if (known !== undefined && known.size === size && known.mtimeMs === mtimeMs) return known.etag;
  const etag = digestFile(real).then((hex) => `"${hex}"`);
  digests.set(real, { size, mtimeMs, etag });
  // A failed digest is not kept: the next request reads the file again.
  etag.catch(() => {
    if (digests.get(real)?.etag === etag) digests.delete(real);
  });
  return etag;
}

async function digestFile(path: string): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path) as AsyncIterable<Buffer>) hash.update(chunk);
  return hash.digest('hex').slice(0, 32);
}

/**
 * True when `If-None-Match` lets the answer be a 304: `*`, or one listed entry that equals the ETag by weak comparison
 * (the `W/` prefix is ignored on both sides). Entries are read as quoted strings, so a comma inside quotes is not a
 * separator.
 */
function matchesEtag(ifNoneMatch: string | null, etag: string): boolean {
  if (ifNoneMatch === null) return false;
  if (ifNoneMatch.trim() === '*') return true;
  const opaque = (tag: string): string => (tag.startsWith('W/') ? tag.slice(2) : tag);
  const target = opaque(etag);
  for (const [entry] of ifNoneMatch.matchAll(/(?:W\/)?"[^"]*"/g)) {
    if (opaque(entry) === target) return true;
  }
  return false;
}

/** The real path, size and modification time of a regular file that stays under the real root, or undefined. */
async function servable(path: string, realRoot: Promise<string>): Promise<{ real: string; size: number; mtimeMs: number } | undefined> {
  try {
    const base = await realRoot;
    const real = await realpath(path);
    if (real !== base && !real.startsWith(base + sep)) return undefined;
    const info = await stat(real);
    return info.isFile() ? { real, size: info.size, mtimeMs: info.mtimeMs } : undefined;
  } catch {
    return undefined;
  }
}

/** The prefix with a leading slash and no trailing slash; `/` (or none) serves at the root. */
function normalizePrefix(prefix: string | undefined): string {
  if (prefix === undefined || prefix === '' || prefix === '/') return '/';
  const withLead = prefix.startsWith('/') ? prefix : '/' + prefix;
  return withLead.endsWith('/') ? withLead.slice(0, -1) : withLead;
}

/**
 * The file a pathname maps to under `root`, or undefined when the request is not under `prefix`, does
 * not decode, or would escape `root`. `relative` is the path below `root`, with `/` separators.
 */
function fileUnder(root: string, pathname: string, prefix: string): { path: string; relative: string } | undefined {
  let rest: string;
  if (prefix === '/') {
    rest = pathname;
  } else if (pathname === prefix) {
    rest = '/';
  } else if (pathname.startsWith(prefix + '/')) {
    rest = pathname.slice(prefix.length);
  } else {
    return undefined;
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(rest);
  } catch {
    return undefined;
  }
  if (decoded.includes('\0')) return undefined;
  const segments = decoded.split('/').filter((segment) => segment !== '' && segment !== '.');
  if (segments.some((segment) => segment === '..')) return undefined;
  const path = resolve(root, ...segments);
  if (path !== root && !path.startsWith(root + sep)) return undefined;
  return { path, relative: segments.join('/') };
}
