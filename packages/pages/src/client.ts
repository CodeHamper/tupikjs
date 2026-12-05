import { h, hydrate } from 'preact';
import type { ComponentType } from 'preact';
import { ISLAND_TAG } from './island.js';

/** Island modules, from `import.meta.glob('./islands/*.tsx')` (lazy) or with `{ eager: true }`. */
export type IslandModules = Readonly<Record<string, unknown>>;

/** Name of an island module from its file: `./islands/Counter.tsx` → `Counter`. */
export function islandNameOf(file: string): string {
  return (file.split('/').pop() ?? file).replace(/\.[^.]+$/, '');
}

/**
 * Hydrates every `<tupik-island>` under `root` with the island module of the same name, loading only the islands
 * the page uses. Returns the number of islands hydrated.
 */
export async function hydrateIslands(modules: IslandModules, root: ParentNode = document): Promise<number> {
  const byName = new Map(Object.entries(modules).map(([file, mod]) => [islandNameOf(file), mod]));
  const elements = [...root.querySelectorAll<HTMLElement>(`${ISLAND_TAG}[data-island]:not([data-hydrated])`)];
  const done = await Promise.all(
    elements.map(async (element) => {
      const name = element.dataset.island ?? '';
      const entry = byName.get(name);
      if (entry === undefined) {
        console.warn(`[tupik] island "${name}" has no module in islands/; it stays static`);
        return 0;
      }
      const mod = typeof entry === 'function' ? await (entry as () => Promise<unknown>)() : entry;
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
      hydrate(h(component, props), element);
      element.dataset.hydrated = '';
      return 1;
    }),
  );
  return done.reduce<number>((sum, value) => sum + value, 0);
}

function componentOf(mod: unknown): ComponentType<Record<string, unknown>> | undefined {
  const value = typeof mod === 'object' && mod !== null && 'default' in mod ? (mod as { default: unknown }).default : mod;
  if (typeof value !== 'function') return undefined;
  const inner = (value as { component?: unknown }).component;
  return (typeof inner === 'function' ? inner : value) as ComponentType<Record<string, unknown>>;
}
