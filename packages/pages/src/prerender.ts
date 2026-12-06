import type { Prerender } from './page.js';

/** A page to render at build time: its route and its `prerender` setting. */
export interface PrerenderTarget {
  readonly pattern: string;
  readonly prerender: Prerender;
}

/** One file of the static build. */
export interface StaticFile {
  readonly path: string;
  /** Output file, relative to the client folder (`about/index.html`). */
  readonly file: string;
  readonly html: string;
}

type Lister = () => Promise<string[]>;

const REGISTRY = Symbol.for('tupik.pages.prerender');

/** Lists registered by `createPages`, shared through `globalThis` so the Vite plugin finds them in the server bundle. */
function registry(): Lister[] {
  const holder = globalThis as unknown as Record<symbol, Lister[] | undefined>;
  return (holder[REGISTRY] ??= []);
}

/** Empties the registry before a server bundle is imported for a build. */
export function clearPrerender(): void {
  registry().length = 0;
}

/** Called by `createPages` with its prerendered pages. */
export function registerPrerender(targets: readonly PrerenderTarget[]): void {
  if (targets.length > 0) registry().push(() => prerenderPaths(targets));
}

/** Every path the loaded server entry asked to prerender, without duplicates. */
export async function collectPrerenderPaths(): Promise<string[]> {
  const lists = await Promise.all(registry().map((list) => list()));
  return [...new Set(lists.flat())];
}

/** URL paths of the targets: a page without parameters is its pattern; a dynamic one, its pattern filled per set. */
export async function prerenderPaths(targets: readonly PrerenderTarget[]): Promise<string[]> {
  const paths: string[] = [];
  for (const { pattern, prerender } of targets) {
    if (prerender === false) continue;
    const dynamic = /[:*]/.test(pattern);
    if (prerender === true) {
      if (dynamic) throw new Error(`pages: ${pattern} has parameters; set prerender to a function that returns them`);
      paths.push(pattern);
      continue;
    }
    for (const params of await prerender()) paths.push(fillPattern(pattern, params));
  }
  return paths;
}

/** `/users/:id` with `{ id: '7' }` → `/users/7`; a wildcard keeps its slashes and encodes each segment. */
export function fillPattern(pattern: string, params: Readonly<Record<string, string>>): string {
  return pattern.replace(/([:*])([A-Za-z_$][\w$]*)/g, (_, kind: string, name: string) => {
    const value = params[name];
    if (value === undefined || value === '') throw new Error(`pages: prerender of ${pattern} is missing "${name}"`);
    return kind === '*' ? value.split('/').map(encodeURIComponent).join('/') : encodeURIComponent(value);
  });
}

/** Output file of a path: `/` → `index.html`, `/about` → `about/index.html`. */
export function fileOf(path: string): string {
  const clean = path.replace(/^\/+|\/+$/g, '');
  if (clean.split('/').some((segment) => segment === '..' || segment === '.')) throw new Error(`pages: refusing to prerender ${path}`);
  return clean === '' ? 'index.html' : `${clean}/index.html`;
}

/** Fetches each path from the app and keeps the HTML; a path that does not answer 200 with HTML fails the build. */
export async function renderStatic(
  fetch: (request: Request) => Response | Promise<Response>,
  paths: readonly string[],
  origin = 'http://localhost',
): Promise<StaticFile[]> {
  const files: StaticFile[] = [];
  for (const path of paths) {
    const response = await fetch(new Request(new URL(path, origin), { headers: { accept: 'text/html' } }));
    const type = response.headers.get('content-type') ?? '';
    if (response.status !== 200 || !type.includes('text/html')) {
      await response.body?.cancel();
      throw new Error(`pages: prerender of ${path} answered ${response.status} ${type}; only a 200 HTML page can be a static file`);
    }
    files.push({ path, file: fileOf(path), html: await response.text() });
  }
  return files;
}
