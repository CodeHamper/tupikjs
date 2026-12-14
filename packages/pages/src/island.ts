import { createContext, h } from 'preact';
import type { ComponentType, FunctionComponent } from 'preact';
import { useContext } from 'preact/hooks';
import type { IslandUse } from './audit.js';

/** Tag that wraps an island in the HTML; `display: contents` keeps it out of the layout. */
export const ISLAND_TAG = 'tupik-island';

const NAME = /^[A-Za-z][\w-]*$/;

/**
 * When an island hydrates: at once (`load`), when the browser is idle, when it scrolls into view, or when a media
 * query matches. `only` skips the server: the HTML carries an empty wrapper and the client mounts the component.
 */
export type Hydrate = 'load' | 'idle' | 'visible' | 'media' | 'only';

export interface IslandOptions {
  /** Default `load`. */
  readonly hydrate?: Hydrate;
  /** Media query for `hydrate: 'media'`, such as `(max-width: 40rem)`. */
  readonly media?: string;
}

/** Island component, as `island` returns it: renders the wrapper on the server, the plain component on the client. */
export type Island<P> = FunctionComponent<P> & { readonly islandName: string; readonly component: ComponentType<P> };

const STRATEGIES: readonly Hydrate[] = ['load', 'idle', 'visible', 'media', 'only'];

/** Name of the island being rendered on the server, so a nested one can be refused. */
const RenderingIsland = createContext<string | undefined>(undefined);

/** Collects the islands one render produced, so a page without any ships no JavaScript. */
let collector: Set<string> | undefined;
/** Every island of that render with its props, in render order, for the audit of what reaches the browser. */
let uses: IslandUse[] | undefined;

/** Runs `render` and returns its output with the names of the islands it rendered and the props each one took. */
export function collectIslands<T>(render: () => T): { result: T; islands: ReadonlySet<string>; uses: readonly IslandUse[] } {
  const previous = collector;
  const previousUses = uses;
  const islands = new Set<string>();
  const rendered: IslandUse[] = [];
  collector = islands;
  uses = rendered;
  try {
    return { result: render(), islands, uses: rendered };
  } finally {
    collector = previous;
    uses = previousUses;
  }
}

/**
 * Marks a component as an island: the server renders it to HTML and writes its props next to it; the client
 * (`hydrateIslands`) loads the module whose file derives `name` (`islandNameOf`) and hydrates only that element, when `options.hydrate` says. With
 * `hydrate: 'only'` the server writes the wrapper and the props but never runs the component. Props must be plain
 * JSON: they are public, the same as anything else in the page.
 */
export function island<P extends object>(name: string, component: ComponentType<P>, options: IslandOptions = {}): Island<P> {
  if (!NAME.test(name)) throw new TypeError(`island: "${name}" is not a valid island name (letters, digits, - and _)`);
  const hydrate = options.hydrate ?? 'load';
  if (!STRATEGIES.includes(hydrate)) throw new TypeError(`island "${name}": hydrate must be one of ${STRATEGIES.join(', ')}`);
  if (hydrate === 'media' && (options.media ?? '') === '') throw new TypeError(`island "${name}": hydrate "media" needs a media query`);
  const timing: Record<string, string> =
    hydrate === 'load' ? {} : hydrate === 'media' ? { 'data-hydrate': hydrate, 'data-media': options.media ?? '' } : { 'data-hydrate': hydrate };
  const wrapper = ((props: P) => {
    const outer = useContext(RenderingIsland);
    if (typeof document !== 'undefined' && collector === undefined) return h(component, props);
    // The client hydrates each island as its own root from the plain component: an island inside another cannot hydrate.
    if (outer !== undefined) {
      throw new Error(`island "${name}" is rendered inside island "${outer}"; nested islands cannot hydrate, render "${name}" next to it or use its plain component`);
    }
    collector?.add(name);
    uses?.push({ name, props });
    const attributes = { 'data-island': name, 'data-props': serializeProps(name, props), ...timing };
    // Client-only: the component never runs here, so it may read `window` at render; the client mounts it.
    if (hydrate === 'only') return h(ISLAND_TAG, attributes);
    return h(RenderingIsland.Provider, { value: name }, h(ISLAND_TAG, attributes, h(component, props)));
  }) as Island<P>;
  Object.defineProperties(wrapper, {
    islandName: { value: name },
    component: { value: component },
    displayName: { value: `Island(${name})` },
  });
  return wrapper;
}

/** JSON of the props of an island; refuses what the client could not rebuild (functions, children, symbols). */
export function serializeProps(name: string, props: object): string {
  return JSON.stringify(props, function replacer(key, value: unknown) {
    if (key === 'children' && this === props) {
      throw new TypeError(`island "${name}": children cannot be sent to the client; pass data props instead`);
    }
    if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') {
      throw new TypeError(`island "${name}": prop "${key}" is a ${typeof value}; island props must be plain JSON`);
    }
    return value;
  });
}
