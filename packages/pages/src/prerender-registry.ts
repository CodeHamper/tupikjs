import type { AuditRender, AuditRoute } from './audit.js';
import { prerenderEntries } from './prerender.js';
import type { BuildFilePage, BuildFileProducer, HtmlFiles, PrerenderEntry, PrerenderTarget, StaticFile, StaticPaths } from './prerender.js';

/** A list of paths the build renders, from one 'prerender' setting or static route set. */
type Lister = () => Promise<string[]>;

/** The same paths as a lister of `createPages`, with the key of each page that declares one. */
type KeyLister = () => Promise<PrerenderEntry[]>;

const REGISTRY = Symbol.for('tupik.pages.prerender');
const KEYS = Symbol.for('tupik.pages.prerenderKeys');
const BUILD_FILES = Symbol.for('tupik.pages.buildFiles');
const NOT_FOUND = Symbol.for('tupik.pages.notFound');
const HTML_FILES = Symbol.for('tupik.pages.htmlFiles');
const AUDIT = Symbol.for('tupik.pages.audit');

/**
 * What a render does about the islands of a page: nothing (`off`, the default: a server never pays for it), keep
 * what it found for the build (`record`), or refuse a classified value passed to an island (`fail`, the dev server).
 */
export type AuditMode = 'off' | 'record' | 'fail';

interface AuditState {
  mode: AuditMode;
  /** One list per `createPages`, computed only when a build asks. */
  readonly routes: (() => readonly AuditRoute[])[];
  readonly renders: AuditRender[];
}

function audit(): AuditState {
  const holder = globalThis as unknown as Record<symbol, AuditState | undefined>;
  return (holder[AUDIT] ??= { mode: 'off', routes: [], renders: [] });
}

/** Lists registered by `createPages`, shared through `globalThis` so the Vite plugin finds them in the server bundle. */
function registry(): Lister[] {
  const holder = globalThis as unknown as Record<symbol, Lister[] | undefined>;
  return (holder[REGISTRY] ??= []);
}

/** The keyed listings of `createPages`, next to `registry()`: only an incremental build reads them. */
function keyRegistry(): KeyLister[] {
  const holder = globalThis as unknown as Record<symbol, KeyLister[] | undefined>;
  return (holder[KEYS] ??= []);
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
  keyRegistry().length = 0;
  buildFileProducers().length = 0;
  slot(NOT_FOUND, false).value = false;
  slot<HtmlFiles>(HTML_FILES, 'directory').value = 'directory';
  const state = audit();
  state.mode = 'off';
  state.routes.length = 0;
  state.renders.length = 0;
}

/** Set by the Vite plugin: before it imports the server bundle of a build, and when the dev server starts. */
export function setAuditMode(mode: AuditMode): void {
  audit().mode = mode;
}

export function auditMode(): AuditMode {
  return audit().mode;
}

/**
 * Called by `createPages` with its page routes. Kept only while a build records (the mode is set before the server
 * bundle is imported): a server, or a dev server that evaluates the app again on every change, holds nothing.
 */
export function registerAuditRoutes(routes: () => readonly AuditRoute[]): void {
  const state = audit();
  if (state.mode === 'record') state.routes.push(routes);
}

/** Every page route of the loaded server entry. */
export function collectAuditRoutes(): AuditRoute[] {
  return audit().routes.flatMap((routes) => [...routes()]);
}

/** Called by a page render while the mode is `record`. */
export function recordAuditRender(render: AuditRender): void {
  audit().renders.push(render);
}

/** The renders recorded since the registries were last emptied. */
export function auditRenders(): readonly AuditRender[] {
  return audit().renders;
}

/** Called by `createPages` with its prerendered pages. */
export function registerPrerender(targets: readonly PrerenderTarget[], trailingSlash: 'always' | 'never' = 'never'): void {
  if (targets.length === 0) return;
  // One listing serves both registries: the parameter sets of a page (an API call, a folder read) are asked for once.
  let listed: Promise<PrerenderEntry[]> | undefined;
  registry().push(async () => {
    listed = prerenderEntries(targets, trailingSlash);
    return (await listed).map((entry) => entry.path);
  });
  if (targets.some((target) => target.key !== undefined)) keyRegistry().push(() => listed ?? prerenderEntries(targets, trailingSlash));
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

/**
 * Every path the loaded server entry asked to prerender, once each, with the key of its page when it declares one.
 * A path listed more than once has no key: which of its sources would answer is not known here.
 */
export async function collectPrerenderEntries(): Promise<PrerenderEntry[]> {
  const listed = (await Promise.all(registry().map((list) => list()))).flat();
  const times = new Map<string, number>();
  for (const path of listed) times.set(path, (times.get(path) ?? 0) + 1);
  const keys = new Map<string, PrerenderEntry['key']>();
  for (const entry of (await Promise.all(keyRegistry().map((list) => list()))).flat()) {
    if (entry.key !== undefined) keys.set(entry.path, entry.key);
  }
  return [...times].map(([path, count]) => {
    const key = count === 1 ? keys.get(path) : undefined;
    return key === undefined ? { path } : { path, key };
  });
}
