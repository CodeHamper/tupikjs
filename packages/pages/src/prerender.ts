import type { Prerender } from './page.js';

/** A page to render at build time: its route and its `prerender` setting. */
export interface PrerenderTarget {
  readonly pattern: string;
  /** URL shape with literal affixes (defaults to `pattern`). */
  readonly urlPattern?: string;
  readonly prerender: Prerender;
  /** With i18n: the locale this route serves. A parameter set that names another `locale` is not rendered here. */
  readonly locale?: string;
}

/** One file of the static build. */
export interface StaticFile {
  readonly path: string;
  /** Output file, relative to the client folder (`about/index.html` or `og/home.png`). */
  readonly file: string;
  readonly body: string | Uint8Array;
  readonly contentType: string;
}

/** Paths served by ordinary app routes that a static build must also write (`/llms.txt`, `/og/home.png`). */
export type StaticPaths = () => readonly string[] | Promise<readonly string[]>;

/** One page the build already rendered, as seen by the files generated after it (`sitemap.xml`). */
export interface BuildFilePage {
  readonly path: string;
  readonly file: string;
}

/** Builds extra files from the rendered pages (`_redirects`, `sitemap.xml`). */
export type BuildFileProducer = (pages: readonly BuildFilePage[]) => readonly StaticFile[];


const NOT_FOUND_PROBE = '/__tupik_404__';

/**
 * Output layout of a prerendered page: `about/index.html` (`directory`, the default) or `about.html` (`file`). A host
 * without `html_handling` (Cloudflare Pages) serves `about.html` at `/about`, so `file` keeps URLs without a slash there.
 */
export type HtmlFiles = 'directory' | 'file';

/** Canonicalizes a page path according to the trailing-slash policy. */
export function canonicalPath(path: string, trailingSlash: 'always' | 'never' = 'never'): string {
  if (path === '/') return path;
  // A file keeps its name under both policies: /llms.txt and /og/home.png are not pages.
  if (/\.[^/]+\/?$/.test(path)) return path;
  if (trailingSlash === 'never') return path.endsWith('/') ? path.slice(0, -1) : path;
  return path.endsWith('/') ? path : path + '/';
}

/** URL paths of the targets: a page without parameters is its pattern; a dynamic one, its pattern filled per set. */
export async function prerenderPaths(targets: readonly PrerenderTarget[], trailingSlash: 'always' | 'never' = 'never'): Promise<string[]> {
  const paths: string[] = [];
  for (const { pattern, urlPattern, prerender, locale } of targets) {
    if (prerender === false) continue;
    const url = urlPattern ?? pattern;
    const dynamic = /[:*]/.test(url);
    if (prerender === true) {
      if (dynamic) throw new Error(`pages: ${url} has parameters; set prerender to a function that returns them`);
      paths.push(canonicalPath(url, trailingSlash));
      continue;
    }
    for (const params of await prerender()) {
      if (locale !== undefined && params['locale'] !== undefined && params['locale'] !== locale) continue;
      paths.push(canonicalPath(fillPattern(url, params), trailingSlash));
    }
  }
  return paths;
}

/** `/users/:id` with `{ id: '7' }` → `/users/7`; a wildcard keeps its slashes and encodes each segment. */
export function fillPattern(pattern: string, params: Readonly<Record<string, string>>): string {
  return fill(pattern, params, 'prerender');
}

/** Fills a pattern on behalf of `caller`, which names the errors. */
export function fill(pattern: string, params: Readonly<Record<string, string>>, caller: string): string {
  return pattern.replace(/([:*])([A-Za-z_$][\w$]*)/g, (_, kind: string, name: string) => {
    const value = params[name];
    if (value === undefined || value === '') throw new Error(`pages: ${caller} of ${pattern} is missing "${name}"`);
    if (value === '.' || value === '..') throw new Error(`pages: ${caller} of ${pattern} refuses "${name}" set to "${value}"`);
    return kind === '*' ? value.split('/').map(encodeURIComponent).join('/') : encodeURIComponent(value);
  });
}

/**
 * A path without slashes at either end, refusing `.` and `..` segments, a backslash (a folder separator on Windows)
 * and a query or fragment (the output is a file name, not a URL).
 */
function cleanPath(path: string): string {
  const clean = path.replace(/^\/+|\/+$/g, '');
  if (/[\\?#]/.test(clean) || clean.split('/').some((segment) => segment === '..' || segment === '.')) {
    throw new Error(`pages: refusing to prerender ${path}`);
  }
  return clean;
}

/**
 * Output file of a page path. `/` is `index.html` in both layouts; `/about` is `about/index.html` in `directory`
 * and `about.html` in `file`.
 */
export function fileOf(path: string, htmlFiles: HtmlFiles = 'directory'): string {
  const clean = cleanPath(path);
  if (clean === '') return 'index.html';
  return htmlFiles === 'file' ? `${clean}.html` : `${clean}/index.html`;
}

/**
 * Refuses two files of one build with the same output path: `/` and `/index` in the `file` layout would both write
 * `index.html`, and the second would overwrite the first without an error.
 */
export function assertDistinctFiles(files: readonly BuildFilePage[]): void {
  const pathOf = new Map<string, string>();
  for (const { path, file } of files) {
    const other = pathOf.get(file);
    if (other !== undefined) throw new Error(`pages: ${other} and ${path} both write ${file}; rename one of the pages`);
    pathOf.set(file, path);
  }
}

/** A path with a file extension is written as a file at that path; anything else is an HTML page. */
function isAssetPath(path: string): boolean {
  return /\.[^/]+$/.test(path);
}

/** Reads a 200 response as a static file: bytes at its own path for an asset, text under `index.html` for a page. */
async function readStatic(response: Response, path: string, asset: boolean, htmlFiles: HtmlFiles, expectedStatus = 200): Promise<StaticFile> {
  const type = response.headers.get('content-type') ?? '';
  if (response.status !== expectedStatus) {
    await response.body?.cancel();
    throw new Error(`pages: prerender of ${path} answered ${response.status} ${type}; expected ${expectedStatus}`);
  }
  if (asset) {
    return {
      path,
      file: cleanPath(path),
      body: new Uint8Array(await response.arrayBuffer()),
      contentType: type || 'application/octet-stream',
    };
  }
  if (!type.includes('text/html')) {
    await response.body?.cancel();
    throw new Error(`pages: prerender of ${path} answered ${response.status} ${type}; only a 200 HTML page can be a static file`);
  }
  return { path, file: fileOf(path, htmlFiles), body: await response.text(), contentType: type };
}

/** Output file of any prerendered path: an asset keeps its own path, a page follows the `htmlFiles` layout. */
export function outputFile(path: string, htmlFiles: HtmlFiles = 'directory'): string {
  return isAssetPath(path) ? cleanPath(path) : fileOf(path, htmlFiles);
}

/** How a static render is paced. */
export interface RenderStaticLimit {
  /**
   * How many paths are rendered at once (default 1, one after the other). More helps when loaders wait on I/O;
   * the render itself is synchronous. The loaders of different pages then run interleaved, so they must not share
   * mutable state.
   */
  readonly concurrency?: number;
}

export interface RenderStaticEachOptions extends RenderStaticLimit {
  readonly origin?: string;
  readonly htmlFiles?: HtmlFiles;
  /**
   * Receives each file as soon as it is rendered, to write it; a promise is awaited before that slot takes the
   * next path, so at most `concurrency` files are in memory at a time.
   */
  readonly write: (file: StaticFile) => void | Promise<void>;
}

/** Runs `task` over `items` with at most `limit` running; after a failure no new item starts and the first error is thrown. */
async function eachLimit<T>(items: readonly T[], limit: number, task: (item: T, index: number) => Promise<void>): Promise<void> {
  let next = 0;
  let failed = false;
  const worker = async (): Promise<void> => {
    while (!failed && next < items.length) {
      const index = next;
      next += 1;
      try {
        await task(items[index] as T, index);
      } catch (error) {
        failed = true;
        throw error;
      }
    }
  };
  const settled = await Promise.allSettled(Array.from({ length: Math.min(limit, items.length) }, worker));
  const rejected = settled.find((result) => result.status === 'rejected');
  if (rejected !== undefined) throw rejected.reason;
}

function checkedConcurrency(value: number | undefined): number {
  if (value === undefined) return 1;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) throw new Error('pages: prerender `concurrency` must be a positive whole number');
  return value;
}

/** The shared loop: validates the paths, then fetches, reads and hands over each one, at most `concurrency` at a time. */
async function renderEach(
  fetch: (request: Request) => Response | Promise<Response>,
  paths: readonly string[],
  origin: string,
  htmlFiles: HtmlFiles,
  concurrency: number | undefined,
  take: (file: StaticFile, index: number) => void | Promise<void>,
): Promise<void> {
  const limit = checkedConcurrency(concurrency);
  // Validate before building any URL: `new URL('/..', origin)` would normalize to `/` and render the wrong page.
  for (const path of paths) cleanPath(path);
  await eachLimit(paths, limit, async (path, index) => {
    const asset = isAssetPath(path);
    const response = await fetch(new Request(new URL(path, origin), { headers: { accept: asset ? '*/*' : 'text/html' } }));
    await take(await readStatic(response, path, asset, htmlFiles), index);
  });
}

/**
 * Fetches each path from the app and hands the file to `write` as soon as it is ready, without keeping its body:
 * the result lists only the path and the output file of each one, in the order of `paths`. At most `concurrency`
 * paths are fetched and written at once. The same rules as `renderStatic` decide what a path becomes.
 */
export async function renderStaticEach(
  fetch: (request: Request) => Response | Promise<Response>,
  paths: readonly string[],
  options: RenderStaticEachOptions,
): Promise<BuildFilePage[]> {
  const pages = new Array<BuildFilePage>(paths.length);
  await renderEach(fetch, paths, options.origin ?? 'http://localhost', options.htmlFiles ?? 'directory', options.concurrency, async (file, index) => {
    await options.write(file);
    pages[index] = { path: file.path, file: file.file };
  });
  return pages;
}

/**
 * Fetches each path from the app and keeps the response. A path with an extension (`/llms.txt`, `/og/home.png`)
 * keeps its bytes and its own path; a path without one must answer 200 with HTML and is written as `<path>/index.html`
 * (or `<path>.html` with `htmlFiles: 'file'`). Every file stays in memory until it returns: for a large site, use
 * `renderStaticEach` and write each file as it arrives.
 */
export async function renderStatic(
  fetch: (request: Request) => Response | Promise<Response>,
  paths: readonly string[],
  origin = 'http://localhost',
  htmlFiles: HtmlFiles = 'directory',
  limit: RenderStaticLimit = {},
): Promise<StaticFile[]> {
  const files = new Array<StaticFile>(paths.length);
  await renderEach(fetch, paths, origin, htmlFiles, limit.concurrency, (file, index) => void (files[index] = file));
  return files;
}

/** Fetches a path that does not exist and keeps the `_404` page it answers as `404.html`. */
export async function renderNotFound(
  fetch: (request: Request) => Response | Promise<Response>,
  origin = 'http://localhost',
): Promise<StaticFile> {
  const response = await fetch(new Request(new URL(NOT_FOUND_PROBE, origin), { headers: { accept: 'text/html' } }));
  const file = await readStatic(response, NOT_FOUND_PROBE, false, 'directory', 404);
  return { ...file, path: '/404.html', file: '404.html' };
}
