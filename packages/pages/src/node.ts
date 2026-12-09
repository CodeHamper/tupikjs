import { createReadStream } from 'node:fs';
import { realpath, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { Readable } from 'node:stream';

/** Anything that can answer a web `Request` (a Tupik app, or a `withStatic` wrapper). */
export interface FetchHandler {
  fetch(request: Request): Promise<Response>;
}

export interface WithStaticOptions {
  /** Directory to serve files from (the built client folder, e.g. `dist/client`). */
  readonly dir: string;
  /** URL prefix the files live under; the prefix is stripped before mapping to `dir` (default: serve at the root). */
  readonly prefix?: string;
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
 */
export function withStatic(app: FetchHandler, options: WithStaticOptions): FetchHandler {
  const root = resolve(options.dir);
  const prefix = normalizePrefix(options.prefix);
  // Symlinks are resolved before serving: a link inside `dir` that points outside it is not followed.
  let realRoot: Promise<string> | undefined;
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
      const { real, size } = found;
      const headers = new Headers({
        'content-length': String(size),
        'x-content-type-options': 'nosniff',
        'content-type': CONTENT_TYPES[extname(real).toLowerCase()] ?? 'application/octet-stream',
        'cache-control':
          pathname.startsWith('/assets/') || file.relative.split('/')[0] === 'assets'
            ? 'public, max-age=31536000, immutable'
            : 'no-cache',
      });
      if (request.method === 'HEAD') return new Response(null, { headers });
      const body = Readable.toWeb(createReadStream(real)) as ReadableStream<Uint8Array>;
      return new Response(body, { headers });
    },
  };
}

/** The real path and size of a regular file that stays under the real root, or undefined. */
async function servable(path: string, realRoot: Promise<string>): Promise<{ real: string; size: number } | undefined> {
  try {
    const base = await realRoot;
    const real = await realpath(path);
    if (real !== base && !real.startsWith(base + sep)) return undefined;
    const info = await stat(real);
    return info.isFile() ? { real, size: info.size } : undefined;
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
