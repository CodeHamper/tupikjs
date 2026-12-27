import { islandNameOf } from './island-name.js';
import type { Prerender, PrerenderKey } from './page.js';

/** A page to render at build time: its route and its `prerender` setting. */
export interface PrerenderTarget {
  readonly pattern: string;
  /** URL shape with literal affixes (defaults to `pattern`). */
  readonly urlPattern?: string;
  readonly prerender: Prerender;
  /** With i18n: the locale this route serves. A parameter set that names another `locale` is not rendered here. */
  readonly locale?: string;
  /** The `prerenderKey` of the page, for an incremental build. */
  readonly key?: PrerenderKey;
}

/** One path a build renders, with the key of its page when the page declares one. */
export interface PrerenderEntry {
  readonly path: string;
  /** Resolves the `prerenderKey` of the page for this path; only an incremental build calls it. */
  readonly key?: () => Promise<string | undefined>;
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

/** The key of one path, checked: anything but a string that is not empty, or `undefined`, names the path in an error. */
async function resolveKey(key: PrerenderKey, params: Readonly<Record<string, string>>, path: string): Promise<string | undefined> {
  const value: unknown = typeof key === 'function' ? await key(params) : key;
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || value === '') throw new Error(`pages: prerenderKey of ${path} must be a string that is not empty, or undefined`);
  return value;
}

/**
 * The paths of the targets, each with the key of its page when the page declares `prerenderKey`: a page without
 * parameters is its pattern; a dynamic one, its pattern filled per set. The key function receives the parameter set,
 * with the `locale` of the route when it has one.
 */
export async function prerenderEntries(targets: readonly PrerenderTarget[], trailingSlash: 'always' | 'never' = 'never'): Promise<PrerenderEntry[]> {
  const entries: PrerenderEntry[] = [];
  const add = (path: string, key: PrerenderKey | undefined, params: Readonly<Record<string, string>>, locale: string | undefined): void => {
    if (key === undefined) return void entries.push({ path });
    const withLocale = locale === undefined ? params : { ...params, locale };
    entries.push({ path, key: () => resolveKey(key, withLocale, path) });
  };
  for (const { pattern, urlPattern, prerender, locale, key } of targets) {
    if (prerender === false) continue;
    const url = urlPattern ?? pattern;
    const dynamic = /[:*]/.test(url);
    if (prerender === true) {
      if (dynamic) throw new Error(`pages: ${url} has parameters; set prerender to a function that returns them`);
      add(canonicalPath(url, trailingSlash), key, {}, locale);
      continue;
    }
    for (const params of await prerender()) {
      if (locale !== undefined && params['locale'] !== undefined && params['locale'] !== locale) continue;
      add(canonicalPath(fillPattern(url, params), trailingSlash), key, params, locale);
    }
  }
  return entries;
}

/** URL paths of the targets: a page without parameters is its pattern; a dynamic one, its pattern filled per set. */
export async function prerenderPaths(targets: readonly PrerenderTarget[], trailingSlash: 'always' | 'never' = 'never'): Promise<string[]> {
  return (await prerenderEntries(targets, trailingSlash)).map((entry) => entry.path);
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

/**
 * Reads a 200 response as a static file: bytes at its own path for an asset (or an extensionless non-HTML
 * response, as in `/_headers`), text under `index.html` for a page.
 */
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
  // An extensionless path answering non-HTML is a file of its own (as in `/_headers`), not a page.
  if (!type.includes('text/html') && expectedStatus === 200) {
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

/** What `checkLinks` knows about the site besides the files it is given. */
export interface CheckLinksOptions {
  /** The public base path of the site (`/docs/`): a link under it is taken as a link to the path after it. Default `/`. */
  readonly base?: string;
  /**
   * URL patterns of the pages rendered per request (`/users/:id`, `/files/*rest`). A link that matches one is
   * accepted, and its fragment is not checked: that page has no file to read the ids from.
   */
  readonly routes?: readonly string[];
}

/** What a link points at: the path that names it in an error and, for an HTML page, the ids of its elements. */
interface LinkTarget {
  readonly path: string;
  readonly ids: ReadonlySet<string> | undefined;
}

const ENTITIES: Readonly<Record<string, string>> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>' };

/** The text of an attribute value: named entities an HTML serializer writes, and numeric ones. */
export function decodeEntities(value: string): string {
  return value.replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (whole, decimal?: string, hex?: string, name?: string) => {
    if (name !== undefined) return ENTITIES[name.toLowerCase()] ?? whole;
    const code = decimal !== undefined ? Number.parseInt(decimal, 10) : Number.parseInt(hex ?? '', 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  });
}

/** Percent-decoded when the text is well formed, as written otherwise. */
function decodePercent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** A comment, a whole `script` or `style` element (their text is not markup), or an opening tag with its attributes. */
const MARKUP = /<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1\s*>|<([a-z][^\s/>]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
export const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

/** The `id` and `href` attributes of the tags of a document, read without building a tree. */
function idsAndLinks(html: string): { readonly ids: Set<string>; readonly hrefs: string[] } {
  const ids = new Set<string>();
  const hrefs: string[] = [];
  for (const [, raw, tag, attributes] of html.matchAll(MARKUP)) {
    if (raw !== undefined || tag === undefined || attributes === undefined) continue;
    for (const [, name, double, single, bare] of attributes.matchAll(ATTRIBUTE)) {
      const value = double ?? single ?? bare;
      if (name === undefined || value === undefined) continue;
      const attribute = name.toLowerCase();
      if (attribute === 'id') ids.add(decodeEntities(value));
      // `<base href>` is not a link, it is the address the relative ones resolve against.
      else if (attribute === 'href' && tag.toLowerCase() !== 'base') hrefs.push(decodeEntities(value).trim());
    }
  }
  return { ids, hrefs };
}

/** The form two spellings of one page share: percent-decoded, without the trailing slash. */
function linkKey(path: string): string {
  return canonicalPath(decodePercent(path), 'never');
}

/** A route pattern as an expression over a `linkKey`: `:name` is one segment, `*name` is the rest of the path. */
function routeMatcher(pattern: string): RegExp {
  const source = canonicalPath(pattern, 'never')
    .split(/([:*][A-Za-z_$][\w$]*)/)
    .map((part, index) => (index % 2 === 0 ? part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : part.startsWith('*') ? '.+' : '[^/]+'))
    .join('');
  return new RegExp(`^${source}$`);
}

/** A link of a rendered page that has no target. */
export interface BrokenLink {
  /** Path of the page that holds the link. */
  readonly from: string;
  readonly href: string;
  readonly reason: string;
}

/**
 * Checks the internal links of the rendered files: every `href` that starts with `/` or `#` must name a file of the
 * build and, when it carries a fragment, an `id` of that page. Throws one error that lists each `page -> href` once,
 * sorted, saying whether the page or the id is missing; returns when every link has a target.
 *
 * A page is found by its path under either trailing slash policy, or by its output file (`/about/index.html`, or
 * `/about.html` in the `file` layout). The query string is dropped, and `#` and `#top` are the top of any document.
 * Not checked: another origin or scheme (`https:`, `mailto:`, `tel:`, `data:`, `javascript:`, `//host`), a relative
 * link (`guide`, `../guide`, `?page=2`), a link whose last segment has an extension other than `.html` or `.md`
 * (an asset: `.css`, `.png`, `.xml`), and the fragment of a link to a file that is not HTML. Only `text/html` files
 * are read for links and ids; comments and the text of `script` and `style` are skipped.
 */
export function checkLinks(pages: readonly StaticFile[], options: CheckLinksOptions = {}): void {
  const broken = brokenLinks(pages, options);
  if (broken.length === 0) return;
  const lines = broken.map(({ from, href, reason }) => `${from} -> ${href} (${reason})`);
  throw new Error(`tupik-pages: broken internal links (\`checkLinks\`):\n  ${lines.join('\n  ')}`);
}

/** The links `checkLinks` refuses, each pair once, sorted by page and then by link. */
export function brokenLinks(pages: readonly StaticFile[], options: CheckLinksOptions = {}): BrokenLink[] {
  const base = options.base !== undefined && options.base.startsWith('/') ? options.base.replace(/\/+$/, '') : '';
  const routes = (options.routes ?? []).map(routeMatcher);
  const targets = new Map<string, LinkTarget>();
  const documents: { readonly path: string; readonly ids: ReadonlySet<string>; readonly hrefs: readonly string[] }[] = [];
  for (const { path, file, body, contentType } of pages) {
    const document = typeof body === 'string' && contentType.includes('text/html') ? idsAndLinks(body) : undefined;
    const target: LinkTarget = { path, ids: document?.ids };
    targets.set(linkKey(path), target);
    targets.set(linkKey('/' + file), target);
    if (document !== undefined) documents.push({ path, ...document });
  }

  /** Why the link has no target, or undefined when it has one or is not checked. */
  const problem = (own: LinkTarget, href: string): string | undefined => {
    if (!/^(?:#|\/(?![/\\]))/.test(href)) return undefined;
    const hashAt = href.indexOf('#');
    const fragment = hashAt === -1 ? '' : decodePercent(href.slice(hashAt + 1));
    let path = (hashAt === -1 ? href : href.slice(0, hashAt)).split('?')[0] ?? '';
    let target = own;
    if (path !== '') {
      if (base !== '' && (path === base || path.startsWith(base + '/'))) path = path.slice(base.length) || '/';
      const extension = /\.([^/.]+)\/?$/.exec(path)?.[1]?.toLowerCase();
      if (extension !== undefined && extension !== 'html' && extension !== 'md') return undefined;
      const key = linkKey(path);
      const found = targets.get(key);
      if (found === undefined) return routes.some((route) => route.test(key)) ? undefined : 'no such page';
      target = found;
    }
    if (fragment === '' || fragment.toLowerCase() === 'top' || target.ids === undefined || target.ids.has(fragment)) return undefined;
    return `no id "${fragment}" on ${target.path}`;
  };

  const broken: BrokenLink[] = [];
  for (const { path, ids, hrefs } of documents) {
    const own: LinkTarget = { path, ids };
    for (const href of new Set(hrefs)) {
      const reason = problem(own, href);
      if (reason !== undefined) broken.push({ from: path, href, reason });
    }
  }
  const order = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
  return broken.sort((a, b) => order(a.from, b.from) || order(a.href, b.href));
}

/** The part of a chunk of the Vite client manifest (`.vite/manifest.json`) that `islandPreloads` reads. */
export interface ClientManifestChunk {
  /** The built file, relative to the client folder. */
  readonly file: string;
  /** The source file of the chunk, relative to the Vite root. */
  readonly src?: string;
  readonly isEntry?: boolean;
  /** True for a chunk loaded with `import()`, as every module of a lazy `import.meta.glob` is. */
  readonly isDynamicEntry?: boolean;
  /** Manifest keys of the chunks this one imports statically. */
  readonly imports?: readonly string[];
}

/** The Vite client manifest, as far as `islandPreloads` reads it. */
export type ClientManifest = Readonly<Record<string, ClientManifestChunk>>;

/** `base` and a root-relative path joined with exactly one slash between them. */
export function withBase(base: string, path: string): string {
  const head = base.endsWith('/') ? base : base + '/';
  return head + path.replace(/^\//, '');
}

/**
 * URLs of the chunks the islands named in `islands` load, each starting with `base`: the chunk of each island and
 * every chunk it imports statically, through the imports of those. Each URL is listed once, in the order of first
 * use. A page that preloads them does not wait for the client entry to run before it starts to fetch its islands.
 *
 * The chunk of an island is the dynamic entry (`isDynamicEntry`) whose source file derives the name of the island,
 * by the same `islandNameOf` the client uses: `src/islands/admin/UserTable.tsx` is `admin-UserTable`. Left out: an
 * island without a chunk (an eager glob puts it in the entry), a name two dynamic entries derive (either could be
 * the island), the dynamic imports of a chunk (other islands, loaded only on demand) and an entry chunk with what
 * only it imports (the page already loads the client entry as a script).
 */
export function islandPreloads(manifest: ClientManifest, islands: Iterable<string>, base = '/'): string[] {
  const chunkOf = new Map<string, ClientManifestChunk | undefined>();
  for (const [key, chunk] of Object.entries(manifest)) {
    if (chunk.isDynamicEntry !== true) continue;
    const name = islandNameOf(chunk.src ?? key);
    chunkOf.set(name, chunkOf.has(name) ? undefined : chunk);
  }
  const files = new Set<string>();
  const add = (chunk: ClientManifestChunk | undefined): void => {
    if (chunk === undefined || chunk.isEntry === true || files.has(chunk.file)) return;
    files.add(chunk.file);
    for (const key of chunk.imports ?? []) add(manifest[key]);
  };
  for (const name of islands) add(chunkOf.get(name));
  return [...files].map((file) => withBase(base, file));
}

const ISLAND_ELEMENT = /<tupik-island\s+data-island="([^"]+)"/g;

/** Names of the islands a rendered document holds, each once, in the order they appear. */
export function islandsOf(html: string): string[] {
  return [...new Set([...html.matchAll(ISLAND_ELEMENT)].map((match) => match[1] ?? ''))];
}

/**
 * `html` with one `<link rel="modulepreload">` per href, each once and in the order given, right before the first
 * `</head>`. Without hrefs the document is returned as it is; with hrefs and no `</head>` it throws, naming `path`:
 * there is no head to write the links into.
 */
export function withModulePreloads(html: string, hrefs: readonly string[], path: string): string {
  const links = [...new Set(hrefs)].map((href) => `<link rel="modulepreload" href="${href.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}">`).join('');
  if (links === '') return html;
  const at = html.search(/<\/head\s*>/i);
  if (at === -1) throw new Error(`tupik-pages: \`preloadIslands\` found no </head> in ${path} to write the modulepreload links before`);
  return html.slice(0, at) + links + html.slice(at);
}
