import { h, render } from 'preact';
import type { Attributes, ComponentType } from 'preact';
import { fill } from './prerender.js';

/** One value of a query object, written as text. */
export type QueryValue = string | number | boolean;

/**
 * A query as an object: keys and values are percent-encoded, an array repeats its key in order, and `null`,
 * `undefined` and an empty array are left out. An empty string stays, as `key=`.
 */
export type QueryValues = Readonly<Record<string, QueryValue | readonly QueryValue[] | null | undefined>>;

/** The address a test starts at. */
export interface RouteTestOptions {
  /** A route pattern as `href` takes it (`/posts/:slug`, `/docs/*path`) or a plain path. It starts with `/`. */
  readonly route: string;
  /** The parameters of the pattern, encoded as `href` encodes them: a wildcard keeps its slashes. */
  readonly params?: Readonly<Record<string, string>>;
  /** An object of values, or a query already written, with or without the `?`. */
  readonly query?: string | QueryValues;
  /** The fragment, with or without the `#`. */
  readonly hash?: string;
}

/** What `setTestRoute` returns. */
export interface TestRoute {
  /** The address now in `location`: path, query and fragment. */
  readonly url: string;
  /** Puts the previous address back. A second call does nothing. */
  readonly restore: () => void;
}

/** The options of `mountRoute`: the address, where to render, and `props`, required when the component requires any. */
export type MountRouteOptions<P> = RouteTestOptions & {
  /** The element to render into. Without it, a `div` is added to `document.body` and removed by `unmount`. */
  readonly container?: Element;
} & ({} extends P ? { readonly props?: P } : { readonly props: P });

/** A component mounted by `mountRoute`. */
export interface MountedRoute<P> {
  /** The element the component is rendered in. */
  readonly container: Element;
  /** The address the component was mounted at. */
  readonly url: string;
  /** Renders again with `props` in place of the previous ones, or with the same ones without it. The address stays. */
  readonly rerender: (props?: P) => void;
  /** Unmounts, removes the container it created (or empties yours) and restores the address. A second call does nothing. */
  readonly unmount: () => void;
}

/** Escapes what would end or change a query or fragment already written; `%` stays, so an encoded text is not encoded twice. */
function escapeWritten(text: string): string {
  return text.replace(/[^\x21-\x7e]+|["#<>`]/g, encodeURIComponent);
}

function searchOf(query: string | QueryValues): string {
  if (typeof query === 'string') return escapeWritten(query.replace(/^\?+/, ''));
  const pairs: string[] = [];
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    const items: readonly unknown[] = Array.isArray(value) ? value : [value];
    for (const item of items) {
      if (typeof item !== 'string' && typeof item !== 'number' && typeof item !== 'boolean') {
        throw new TypeError(`pages: routeUrl query "${key}" must be a string, a number, a boolean or an array of them`);
      }
      pairs.push(`${encodeURIComponent(key)}=${encodeURIComponent(item)}`);
    }
  }
  return pairs.join('&');
}

/**
 * The address of a route in a test, as path, query and fragment:
 * `routeUrl({ route: '/posts/:slug', params: { slug: 'a b' }, query: { tag: ['x', 'y'] } })` is
 * `/posts/a%20b?tag=x&tag=y`. It is pure and needs no DOM.
 *
 * Parameters are filled as in `href`. A `query` or `hash` given as text is kept as written, except for characters a URL
 * cannot hold there (spaces, quotes, non-ASCII, an inner `#`), which are encoded. An empty one adds nothing.
 *
 * Throws a `TypeError` for a route that does not start with a single `/`, a missing or refused parameter, a query value
 * of another type, and a route that already has a `?` or `#` together with a `query` or `hash`.
 */
export function routeUrl(options: RouteTestOptions): string {
  const { route, params = {}, query = '', hash = '' } = options;
  if (typeof route !== 'string' || !route.startsWith('/')) {
    throw new TypeError(`pages: routeUrl needs a route that starts with "/", got ${JSON.stringify(route)}`);
  }
  for (const [name, value] of Object.entries(params)) {
    if (value !== undefined && typeof value !== 'string') throw new TypeError(`pages: routeUrl of ${route} needs "${name}" as a string`);
  }
  let path: string;
  try {
    path = fill(route, params, 'routeUrl');
  } catch (error) {
    // `fill` throws only errors; the message is the one of `href`, with the name of this function.
    throw new TypeError((error as Error).message, { cause: error });
  }
  // `//name` is another host, not a path: a wildcard value that starts with a slash gets here too.
  if (/^\/[/\\]/.test(path)) throw new TypeError(`pages: routeUrl of ${route} gives ${path}, which is not a path`);
  const search = searchOf(query);
  const fragment = escapeWritten(hash.replace(/^#+/, ''));
  if (/[?#]/.test(route) && (search !== '' || fragment !== '')) {
    throw new TypeError(`pages: routeUrl of ${route} already has a query or fragment; write it there or in the options, not in both`);
  }
  return path + (search === '' ? '' : `?${search}`) + (fragment === '' ? '' : `#${fragment}`);
}

function requireDom(caller: string): Window & typeof globalThis {
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof window.history === 'undefined') {
    throw new Error(`pages: ${caller} needs a DOM; run the test in jsdom (// @vitest-environment jsdom)`);
  }
  return window;
}

function applyRoute(options: RouteTestOptions, caller: string): TestRoute {
  const { history, location } = requireDom(caller);
  const current = (): string => location.pathname + location.search + location.hash;
  const url = routeUrl(options);
  const previous = current();
  const state: unknown = history.state;
  history.replaceState(null, '', url);
  let restored = false;
  return {
    url: current(),
    restore: () => {
      if (restored) return;
      restored = true;
      history.replaceState(state, '', previous);
    },
  };
}

/**
 * Puts the address of a route in `location`, with `history.replaceState`: nothing loads, and no `popstate` or
 * `hashchange` event is fired. Call `restore` at the end of the test; with more than one route set, restore them in
 * reverse order. Throws without a DOM.
 */
export function setTestRoute(options: RouteTestOptions): TestRoute {
  return applyRoute(options, 'setTestRoute');
}

/**
 * Sets the address of a route and renders a Preact component there, for a component that reads `location`:
 *
 * ```ts
 * const page = mountRoute(Search, { route: '/search', query: { q: 'tea' }, props: { limit: 10 } });
 * page.container.textContent;
 * page.unmount();
 * ```
 *
 * It is not a router: it matches nothing, runs no loader or layout and passes no route data to the component. The
 * render is synchronous; effects and state updates run later, as Preact schedules them. When a render throws, first or
 * later, everything is cleaned up as in `unmount` and the error is thrown again. Throws without a DOM.
 */
export function mountRoute<P>(Component: ComponentType<P>, options: MountRouteOptions<P>): MountedRoute<P> {
  const { document, Element } = requireDom('mountRoute');
  const given = options.container;
  if (given !== undefined && !(given instanceof Element)) throw new TypeError('pages: mountRoute container must be an element');
  const { url, restore } = applyRoute(options, 'mountRoute');
  const container = given ?? document.body.appendChild(document.createElement('div'));
  let mounted = true;
  const unmount = (): void => {
    if (!mounted) return;
    mounted = false;
    try {
      render(null, container);
    } finally {
      if (given === undefined) container.remove();
      else container.replaceChildren();
      restore();
    }
  };
  let current = (options as { readonly props?: P }).props;
  const draw = (): void => {
    try {
      // Without props the component has none required (see MountRouteOptions), so an empty object is a valid P.
      render(h(Component, (current ?? {}) as Attributes & P), container);
    } catch (error) {
      try {
        unmount();
      } catch {
        // The error of the render is the one to report.
      }
      throw error;
    }
  };
  draw();
  return {
    container,
    url,
    rerender: (props) => {
      if (!mounted) throw new Error('pages: mountRoute cannot rerender after unmount');
      if (props !== undefined) current = props;
      draw();
    },
    unmount,
  };
}
