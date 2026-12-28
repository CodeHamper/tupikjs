import { h, hydrate, render } from 'preact';
import type { ComponentType } from 'preact';
import { ISLAND_TAG } from './island.js';
import { islandNameOf } from './island-name.js';

export { islandNameOf };
export { readConsent, writeConsent } from './consent-choice.js';
export type { ConsentChoice } from './consent-choice.js';
export { errorEndpoint, reportErrors } from './error-report.js';
export type { ReportErrorsOptions } from './error-report.js';

/**
 * Island modules, from `import.meta.glob('./islands/*.tsx')` (lazy) or with `{ eager: true }`. A glob that also
 * matches subfolders works too: a file in a subfolder is named with its folders (see `islandNameOf`).
 */
export type IslandModules = Readonly<Record<string, unknown>>;

/**
 * Hydrates every `<tupik-island>` under `root` with the island module of the same name, loading only the islands
 * the page uses. Islands marked `idle`, `visible` or `media` load their module and hydrate when that moment comes;
 * one marked `only` was not rendered on the server and is mounted at once. Resolves with the number of islands
 * hydrated or mounted now (`load`, `only`); the deferred ones follow on their own.
 *
 * The name of a module is derived from its key by `islandNameOf`: `./islands/Counter.tsx` is `Counter`,
 * `./islands/admin/UserTable.tsx` is `admin-UserTable`. Two keys that derive the same name reject with an error that
 * names both files, before any island is hydrated: one would otherwise replace the other without a trace.
 */
export async function hydrateIslands(modules: IslandModules, root: ParentNode = document): Promise<number> {
  const byName = new Map<string, unknown>();
  const fileOf = new Map<string, string>();
  for (const [file, mod] of Object.entries(modules)) {
    const name = islandNameOf(file);
    const other = fileOf.get(name);
    if (other !== undefined) throw new Error(`tupik-pages: duplicate island name "${name}" (${other}, ${file}); rename one of the files`);
    fileOf.set(name, file);
    byName.set(name, mod);
  }
  const elements = [...root.querySelectorAll<HTMLElement>(`${ISLAND_TAG}[data-island]:not([data-hydrated])`)];
  const done = await Promise.all(
    elements.map((element) => {
      const run = (): Promise<number> => hydrateOne(element, byName);
      const strategy = element.dataset.hydrate ?? 'load';
      // A client-only island has no server HTML to wait behind: it mounts at once, like `load`.
      if (strategy === 'load' || strategy === 'only') return run();
      schedule(element, strategy, () => void run());
      return 0;
    }),
  );
  return done.reduce<number>((sum, value) => sum + value, 0);
}

/** Waits for the moment an island asked for, then calls `run` once. */
function schedule(element: HTMLElement, strategy: string, run: () => void): void {
  if (strategy === 'idle') {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 2000 });
    else setTimeout(run, 200);
    return;
  }
  if (strategy === 'visible' && typeof IntersectionObserver === 'function') {
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        run();
      },
      { rootMargin: '200px' },
    );
    // `display: contents` has no box to observe: watch the first child instead.
    observer.observe(element.firstElementChild ?? element);
    return;
  }
  if (strategy === 'media' && typeof matchMedia === 'function') {
    const query = matchMedia(element.dataset.media ?? 'all');
    if (query.matches) return run();
    const listener = (event: MediaQueryListEvent): void => {
      if (!event.matches) return;
      query.removeEventListener('change', listener);
      run();
    };
    query.addEventListener('change', listener);
    return;
  }
  run();
}

/** Elements whose module is loading: a second `hydrateIslands` call must not hydrate them again meanwhile. */
const pending = new WeakSet<HTMLElement>();

async function hydrateOne(element: HTMLElement, byName: ReadonlyMap<string, unknown>): Promise<number> {
  if (element.dataset.hydrated !== undefined || pending.has(element)) return 0;
  const name = element.dataset.island ?? '';
  const entry = byName.get(name);
  if (entry === undefined) {
    console.warn(`[tupik] island "${name}" has no module in islands/; it stays static`);
    return 0;
  }
  pending.add(element);
  try {
    return await hydrateWith(element, name, entry);
  } finally {
    pending.delete(element);
  }
}

async function hydrateWith(element: HTMLElement, name: string, entry: unknown): Promise<number> {
  let mod: unknown;
  try {
    mod = typeof entry === 'function' ? await (entry as () => Promise<unknown>)() : entry;
  } catch (error) {
    console.warn(`[tupik] island "${name}" could not load its module (${error instanceof Error ? error.message : String(error)}); it stays static`);
    return 0;
  }
  const component = componentOf(mod);
  if (component === undefined) {
    console.warn(`[tupik] islands/${name} must export default island("${name}", Component)`);
    return 0;
  }
  let props: Record<string, unknown>;
  try {
    props = JSON.parse(element.dataset.props ?? '{}') as Record<string, unknown>;
  } catch {
    console.warn(`[tupik] island "${name}" has unreadable data-props; it stays static`);
    return 0;
  }
  // A client-only island arrives empty: there is nothing to hydrate, so the component is mounted.
  if (element.dataset.hydrate === 'only') render(h(component, props), element);
  else hydrate(h(component, props), element);
  element.dataset.hydrated = '';
  return 1;
}

function componentOf(mod: unknown): ComponentType<Record<string, unknown>> | undefined {
  const value = typeof mod === 'object' && mod !== null && 'default' in mod ? (mod as { default: unknown }).default : mod;
  if (typeof value !== 'function') return undefined;
  const inner = (value as { component?: unknown }).component;
  return (typeof inner === 'function' ? inner : value) as ComponentType<Record<string, unknown>>;
}
