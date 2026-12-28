import { readFile, stat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import type { Manifest } from 'vite';
import { islandNameOf } from './island-name.js';

/** Most bytes one page may send, per kind. A kind left out has no limit. */
export interface PageBudgets {
  /** The HTML document, inline scripts and styles included. */
  readonly html?: number;
  /** Every stylesheet the page links, plus the styles of the scripts it loads. */
  readonly css?: number;
  /**
   * Every script the page loads: the client entry, what it imports and the chunks of the islands on the page. What an
   * island loads later with `import()`, as the lazy routes of a Router, is printed (`js on demand`) and not counted.
   */
  readonly js?: number;
}

export const BUDGET_KINDS = ['html', 'css', 'js'] as const;
export type BudgetKind = (typeof BUDGET_KINDS)[number];

/** What one HTML page links, read from its markup while it is in memory; only the names are kept. */
export interface PageLinks {
  readonly path: string;
  readonly html: number;
  readonly scripts: readonly string[];
  readonly styles: readonly string[];
  readonly islands: readonly string[];
}

/** Bytes on disk (not compressed) of one page, per kind. */
export interface PageBytes extends Record<BudgetKind, number> {
  readonly path: string;
  /** Scripts the islands of the page load later with `import()`, not in `js`; absent when there are none. */
  readonly jsOnDemand?: number;
}

const attribute = (tag: string, name: string): string | undefined => {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tag);
  const value = match?.[1] ?? match?.[2];
  return value?.replace(/&amp;/g, '&');
};

/** A script source file: the chunk of an island comes from one. */
const SOURCE_FILE = /\.[cm]?[jt]sx?$/;

/** The scripts, stylesheets and islands of an HTML document. */
export function pageLinks(path: string, html: string): PageLinks {
  const scripts: string[] = [];
  const styles: string[] = [];
  for (const [tag] of html.matchAll(/<script\b[^>]*>/gi)) {
    const src = attribute(tag, 'src');
    if (src !== undefined) scripts.push(src);
  }
  for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
    const rel = (attribute(tag, 'rel') ?? '').toLowerCase().split(/\s+/);
    const href = attribute(tag, 'href');
    if (href === undefined) continue;
    if (rel.includes('stylesheet')) styles.push(href);
    else if (rel.includes('modulepreload')) scripts.push(href);
  }
  const islands = [...new Set([...html.matchAll(/\sdata-island="([^"]+)"/g)].map((match) => match[1] ?? ''))];
  return { path, html: Buffer.byteLength(html), scripts, styles, islands };
}

/**
 * The file of the client folder a URL of the site points at: undefined for another origin, a data URL, or a path
 * that would leave the folder.
 */
function localFile(url: string, base: string, client: string): string | undefined {
  if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(url)) return undefined;
  let path = url.split(/[?#]/)[0] ?? '';
  const prefix = base.endsWith('/') ? base : base + '/';
  if (path.startsWith(prefix)) path = path.slice(prefix.length);
  try {
    path = decodeURIComponent(path);
  } catch {
    return undefined;
  }
  const file = resolve(client, path.replace(/^\/+/, ''));
  return file.startsWith(client + sep) ? file : undefined;
}

/**
 * Measures every page: the HTML as written, and the files its links load from the client folder. With the client
 * manifest of Vite, a script also counts what it imports and the styles of those chunks, and each island on the page
 * counts its own chunk, found by the name its source file derives (`islandNameOf`: `islands/Counter.tsx` for `Counter`,
 * `islands/admin/UserTable.tsx` for `admin-UserTable`). A file of another origin
 * is not counted.
 *
 * `jsOnDemand` is every other script those islands can reach through `import()`, at any depth: the lazy routes of a
 * client-side router. The dynamic imports of the client entry are the other islands of the site, so they are not in it.
 */
export async function measurePages(pages: readonly PageLinks[], client: string, base: string): Promise<PageBytes[]> {
  let manifest: Manifest = {};
  try {
    manifest = JSON.parse(await readFile(resolve(client, '.vite', 'manifest.json'), 'utf8')) as Manifest;
  } catch {
    // No manifest (a build that is not Vite's): only the files the HTML names are counted.
  }
  const chunks = Object.values(manifest);
  const byFile = new Map(chunks.map((chunk) => [resolve(client, chunk.file), chunk]));
  const importsOf = (keys: readonly string[] | undefined): Manifest[string][] =>
    (keys ?? []).flatMap((key) => {
      const imported = manifest[key];
      return imported === undefined ? [] : [imported];
    });
  // The client entry and the chunks it imports: shared code an island may import back, whose `import()` list the islands.
  const shared = new Set<Manifest[string]>();
  const share = (chunk: Manifest[string]): void => {
    if (shared.has(chunk)) return;
    shared.add(chunk);
    importsOf(chunk.imports).forEach(share);
  };
  chunks.filter((chunk) => chunk.isEntry === true).forEach(share);
  const sizes = new Map<string, Promise<number>>();
  const sizeOf = (file: string): Promise<number> => {
    let size = sizes.get(file);
    if (size === undefined) {
      size = stat(file).then(
        (found) => found.size,
        () => 0,
      );
      sizes.set(file, size);
    }
    return size;
  };
  const total = async (files: ReadonlySet<string>): Promise<number> => (await Promise.all([...files].map(sizeOf))).reduce((sum, size) => sum + size, 0);

  const measured: PageBytes[] = [];
  for (const page of pages) {
    const scripts = new Set<string>();
    const styles = new Set<string>();
    const add = (file: string): void => {
      if (scripts.has(file)) return;
      scripts.add(file);
      const chunk = byFile.get(file);
      for (const css of chunk?.css ?? []) styles.add(resolve(client, css));
      for (const imported of importsOf(chunk?.imports)) add(resolve(client, imported.file));
    };
    const reached = new Set<Manifest[string]>();
    const reach = (chunk: Manifest[string]): void => {
      if (reached.has(chunk) || shared.has(chunk)) return;
      reached.add(chunk);
      importsOf(chunk.imports).forEach(reach);
      importsOf(chunk.dynamicImports).forEach(reach);
    };
    for (const url of page.scripts) {
      const file = localFile(url, base, client);
      if (file !== undefined) add(file);
    }
    for (const url of page.styles) {
      const file = localFile(url, base, client);
      if (file !== undefined) styles.add(file);
    }
    // Islands load through a dynamic import of the client entry, so their chunks are not in its static imports.
    if (scripts.size > 0) {
      for (const name of page.islands) {
        for (const chunk of chunks) {
          if (chunk.src === undefined || !SOURCE_FILE.test(chunk.src) || islandNameOf(chunk.src) !== name) continue;
          add(resolve(client, chunk.file));
          reach(chunk);
        }
      }
    }
    const later = new Set([...reached].map((chunk) => resolve(client, chunk.file)).filter((file) => !scripts.has(file)));
    const jsOnDemand = await total(later);
    measured.push({ path: page.path, html: page.html, css: await total(styles), js: await total(scripts), ...(jsOnDemand === 0 ? {} : { jsOnDemand }) });
  }
  return measured;
}

function formatBytes(bytes: number): string {
  return bytes < 1000 ? `${bytes} B` : `${(bytes / 1000).toFixed(bytes < 100_000 ? 1 : 0)} kB`;
}

/** Rows shown before the table says how many more there are. */
const MAX_ROWS = 100;

const ON_DEMAND = 'js on demand';

/**
 * The table a build prints: one row per route, with the number of pages it rendered and the largest page of each
 * kind. `routeOf` gives the route of a path; a path it does not know is its own row. The column of the scripts loaded
 * on demand is there only when a page has some.
 */
export function bytesTable(pages: readonly PageBytes[], routeOf: (path: string) => string | undefined): string {
  const rows = new Map<string, { pages: number; jsOnDemand: number } & Record<BudgetKind, number>>();
  for (const page of pages) {
    const route = routeOf(page.path) ?? page.path;
    const row = rows.get(route) ?? { pages: 0, html: 0, css: 0, js: 0, jsOnDemand: 0 };
    row.pages += 1;
    for (const kind of BUDGET_KINDS) row[kind] = Math.max(row[kind], page[kind]);
    row.jsOnDemand = Math.max(row.jsOnDemand, page.jsOnDemand ?? 0);
    rows.set(route, row);
  }
  const sorted = [...rows].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const shown = sorted.slice(0, MAX_ROWS);
  const width = Math.max(5, ...shown.map(([route]) => route.length));
  const onDemand = [...rows.values()].some((row) => row.jsOnDemand > 0);
  const line = (route: string, count: string, cells: readonly string[]): string =>
    `  ${route.padEnd(width)}  ${count.padStart(5)}  ${cells.map((cell, index) => cell.padStart(index < BUDGET_KINDS.length ? 9 : ON_DEMAND.length)).join('  ')}`;
  return [
    'tupik-pages: bytes per route (not compressed; the largest page of each route)',
    line('route', 'pages', [...BUDGET_KINDS, ...(onDemand ? [ON_DEMAND] : [])]),
    ...shown.map(([route, row]) => line(route, String(row.pages), [...BUDGET_KINDS.map((kind) => formatBytes(row[kind])), ...(onDemand ? [formatBytes(row.jsOnDemand)] : [])])),
    ...(sorted.length > shown.length ? [`  ... and ${sorted.length - shown.length} more routes`] : []),
  ].join('\n');
}

/** Checked once, when the plugin is created: a budget is a whole number of bytes, zero or more. */
export function checkedBudgets(budgets: PageBudgets | undefined): PageBudgets {
  if (budgets === undefined) return {};
  if (typeof budgets !== 'object' || budgets === null) throw new Error('tupik-pages: `budgets` must be an object such as { js: 50000 }');
  for (const [kind, limit] of Object.entries(budgets)) {
    if (!(BUDGET_KINDS as readonly string[]).includes(kind)) throw new Error(`tupik-pages: \`budgets.${kind}\` is not a budget; use html, css or js`);
    if (typeof limit !== 'number' || !Number.isSafeInteger(limit) || limit < 0) {
      throw new Error(`tupik-pages: \`budgets.${kind}\` must be a whole number of bytes, zero or more`);
    }
  }
  return budgets;
}

/** One line per page and kind over its budget. */
export function overBudget(pages: readonly PageBytes[], budgets: PageBudgets, routeOf: (path: string) => string | undefined): string[] {
  const found: string[] = [];
  for (const page of pages) {
    for (const kind of BUDGET_KINDS) {
      const limit = budgets[kind];
      if (limit === undefined || page[kind] <= limit) continue;
      const route = routeOf(page.path);
      const where = route === undefined || route === page.path ? page.path : `${page.path} (route ${route})`;
      found.push(`${where}: ${kind} is ${page[kind]} B, over the budget of ${limit} B`);
    }
  }
  return found;
}
