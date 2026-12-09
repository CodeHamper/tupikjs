import type { Prerender } from './page.js';

/** A page to render at build time: its route and its `prerender` setting. */
export interface PrerenderTarget {
  readonly pattern: string;
  /** URL shape with literal affixes (defaults to `pattern`). */
  readonly urlPattern?: string;
  readonly prerender: Prerender;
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

type Lister = () => Promise<string[]>;

const REGISTRY = Symbol.for('tupik.pages.prerender');
const BUILD_FILES = Symbol.for('tupik.pages.buildFiles');
const NOT_FOUND = Symbol.for('tupik.pages.notFound');
const HTML_FILES = Symbol.for('tupik.pages.htmlFiles');
const NOT_FOUND_PROBE = '/__tupik_404__';

/**
 * Output layout of a prerendered page: `about/index.html` (`directory`, the default) or `about.html` (`file`). A host
 * without `html_handling` (Cloudflare Pages) serves `about.html` at `/about`, so `file` keeps URLs without a slash there.
 */
export type HtmlFiles = 'directory' | 'file';

/** Lists registered by `createPages`, shared through `globalThis` so the Vite plugin finds them in the server bundle. */
function registry(): Lister[] {
  const holder = globalThis as unknown as Record<symbol, Lister[] | undefined>;
  return (holder[REGISTRY] ??= []);
}

/** A value shared through `globalThis` under `key`, so the Vite plugin reads what `createPages` set in the server bundle. */
function slot<T>(key: symbol, initial: T): { value: T } {
  const holder = globalThis as unknown as Record<symbol, { value: T } | undefined>;
  return (holder[key] ??= { value: initial });
}

function buildFileProducers(): BuildFileProducer[] {
  const holder = globalThis as unknown as Record<symbol, BuildFileProducer[] | undefined>;
  return (holder[BUILD_FILES] ??= []);
}

/** Empties the registries before a server bundle is imported for a build. */
export function clearPrerender(): void {
  registry().length = 0;
  buildFileProducers().length = 0;
  slot(NOT_FOUND, false).value = false;
  slot<HtmlFiles>(HTML_FILES, 'directory').value = 'directory';
}

/** Called by `createPages` with its prerendered pages. */
export function registerPrerender(targets: readonly PrerenderTarget[], trailingSlash: 'always' | 'never' = 'never'): void {
  if (targets.length > 0) registry().push(() => prerenderPaths(targets, trailingSlash));
}

/** Called by `createPages` with the output layout of its prerendered pages. */
export function registerHtmlFiles(htmlFiles: HtmlFiles): void {
  slot<HtmlFiles>(HTML_FILES, 'directory').value = htmlFiles;
}

/** The output layout `createPages` registered for the static build. */
export function htmlFilesLayout(): HtmlFiles {
  return slot<HtmlFiles>(HTML_FILES, 'directory').value;
}

/** Called by `createPages` with the paths its app routes serve besides pages. */
export function registerStaticPaths(paths: StaticPaths): void {
  registry().push(async () => [...(await paths())]);
}

/** Called by `createPages` with files that do not come from an app route (`_redirects`, `sitemap.xml`). */
export function registerBuildFiles(producer: BuildFileProducer): void {
  buildFileProducers().push(producer);
}

/** Every extra file of the static build, computed from the pages already rendered. */
export function collectBuildFiles(pages: readonly BuildFilePage[]): StaticFile[] {
  return buildFileProducers().flatMap((produce) => [...produce(pages)]);
}

/** Called by `createPages` when it finds a `_404` page. */
export function registerNotFoundPage(): void {
  slot(NOT_FOUND, false).value = true;
}

/** Whether the loaded server entry has a `_404` page to write as `404.html`. */
export function hasNotFoundPage(): boolean {
  return slot(NOT_FOUND, false).value;
}

/** Every path the loaded server entry asked to prerender, without duplicates. */
export async function collectPrerenderPaths(): Promise<string[]> {
  const lists = await Promise.all(registry().map((list) => list()));
  return [...new Set(lists.flat())];
}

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
  for (const { pattern, urlPattern, prerender } of targets) {
    if (prerender === false) continue;
    const url = urlPattern ?? pattern;
    const dynamic = /[:*]/.test(url);
    if (prerender === true) {
      if (dynamic) throw new Error(`pages: ${url} has parameters; set prerender to a function that returns them`);
      paths.push(canonicalPath(url, trailingSlash));
      continue;
    }
    for (const params of await prerender()) paths.push(canonicalPath(fillPattern(url, params), trailingSlash));
  }
  return paths;
}

/** `/users/:id` with `{ id: '7' }` → `/users/7`; a wildcard keeps its slashes and encodes each segment. */
export function fillPattern(pattern: string, params: Readonly<Record<string, string>>): string {
  return pattern.replace(/([:*])([A-Za-z_$][\w$]*)/g, (_, kind: string, name: string) => {
    const value = params[name];
    if (value === undefined || value === '') throw new Error(`pages: prerender of ${pattern} is missing "${name}"`);
    if (value === '.' || value === '..') throw new Error(`pages: prerender of ${pattern} refuses "${name}" set to "${value}"`);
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
export function assertDistinctFiles(files: readonly StaticFile[]): void {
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

/**
 * Fetches each path from the app and keeps the response. A path with an extension (`/llms.txt`, `/og/home.png`)
 * keeps its bytes and its own path; a path without one must answer 200 with HTML and is written as `<path>/index.html`
 * (or `<path>.html` with `htmlFiles: 'file'`).
 */
export async function renderStatic(
  fetch: (request: Request) => Response | Promise<Response>,
  paths: readonly string[],
  origin = 'http://localhost',
  htmlFiles: HtmlFiles = 'directory',
): Promise<StaticFile[]> {
  const files: StaticFile[] = [];
  for (const path of paths) {
    // Validate before building the URL: `new URL('/..', origin)` would normalize to `/` and render the wrong page.
    cleanPath(path);
    const asset = isAssetPath(path);
    const response = await fetch(new Request(new URL(path, origin), { headers: { accept: asset ? '*/*' : 'text/html' } }));
    files.push(await readStatic(response, path, asset, htmlFiles));
  }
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
