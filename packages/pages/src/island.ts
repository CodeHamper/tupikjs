import { h } from 'preact';
import type { ComponentType, FunctionComponent } from 'preact';

/** Tag that wraps an island in the HTML; `display: contents` keeps it out of the layout. */
export const ISLAND_TAG = 'tupik-island';

const NAME = /^[A-Za-z][\w-]*$/;

/** When an island hydrates: at once (`load`), when the browser is idle, when it scrolls into view, or when a media query matches. */
export type Hydrate = 'load' | 'idle' | 'visible' | 'media';

export interface IslandOptions {
  /** Default `load`. */
  readonly hydrate?: Hydrate;
  /** Media query for `hydrate: 'media'`, such as `(max-width: 40rem)`. */
  readonly media?: string;
}

/** Island component, as `island` returns it: renders the wrapper on the server, the plain component on the client. */
export type Island<P> = FunctionComponent<P> & { readonly islandName: string; readonly component: ComponentType<P> };

const STRATEGIES: readonly Hydrate[] = ['load', 'idle', 'visible', 'media'];

/** Collects the islands one render produced, so a page without any ships no JavaScript. */
let collector: Set<string> | undefined;

/** Runs `render` and returns its output with the names of the islands it rendered. */
export function collectIslands<T>(render: () => T): { result: T; islands: ReadonlySet<string> } {
  const previous = collector;
  const islands = new Set<string>();
  collector = islands;
  try {
    return { result: render(), islands };
  } finally {
    collector = previous;
  }
}

/**
 * Marks a component as an island: the server renders it to HTML and writes its props next to it; the client
 * (`hydrateIslands`) loads `islands/<name>` and hydrates only that element, when `options.hydrate` says. Props must
 * be plain JSON: they are public, the same as anything else in the page.
 */
export function island<P extends object>(name: string, component: ComponentType<P>, options: IslandOptions = {}): Island<P> {
  if (!NAME.test(name)) throw new TypeError(`island: "${name}" is not a valid island name (letters, digits, - and _)`);
  const hydrate = options.hydrate ?? 'load';
  if (!STRATEGIES.includes(hydrate)) throw new TypeError(`island "${name}": hydrate must be one of ${STRATEGIES.join(', ')}`);
  if (hydrate === 'media' && (options.media ?? '') === '') throw new TypeError(`island "${name}": hydrate "media" needs a media query`);
  const timing: Record<string, string> =
    hydrate === 'load' ? {} : hydrate === 'media' ? { 'data-hydrate': hydrate, 'data-media': options.media ?? '' } : { 'data-hydrate': hydrate };
  const wrapper = ((props: P) => {
    if (typeof document !== 'undefined' && collector === undefined) return h(component, props);
    collector?.add(name);
    return h(ISLAND_TAG, { 'data-island': name, 'data-props': serializeProps(name, props), ...timing }, h(component, props));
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
