import { createContext, h } from 'preact';
import type { AnchorHTMLAttributes, Component, ComponentChild, ComponentChildren, ComponentType, JSX, TargetedMouseEvent } from 'preact';
import { useCallback, useContext, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { PatternParams } from './href.js';
import { compileRoutes, locationOf, matchCompiled, parseRouteUrl, readRouteUrl } from './router-match.js';
import type { RouteLocation } from './router-match.js';

export { matchPath, matchRoutes, parseRouteUrl } from './router-match.js';
export type { PathMatch, ReadonlySearchParams, RouteLocation, RoutesMatch } from './router-match.js';
export type { PatternParams } from './href.js';

/** What a route component receives. `RouteProps<'/posts/:slug'>` has `params.slug` as a string. */
export interface RouteProps<Pattern extends string = string> extends RouteLocation {
  /** The decoded parameters of the pattern; empty in `notFound`. */
  readonly params: PatternParams<Pattern>;
}

/**
 * A function or class component that takes `RouteProps`. The props are compared both ways, so a component written for
 * `RouteProps<'/posts/:slug'>` fits a list of routes; that its pattern is the one of the route is not checked.
 */
export type RouteComponent =
  | (new (props: never, context?: never) => Component<RouteProps>)
  | { bivarianceHack(props: RouteProps): ComponentChildren }['bivarianceHack'];

/** What a layout receives: the props of the current route, whichever it is, and what goes inside it as `children`. */
export interface LayoutProps<Pattern extends string = string> extends RouteProps<Pattern> {
  /** The next layout, or the screen. A layout that does not render it shows neither. */
  readonly children?: ComponentChildren;
}

/** A function or class component that takes `LayoutProps`, compared as in `RouteComponent`. */
export type LayoutComponent =
  | (new (props: never, context?: never) => Component<LayoutProps>)
  | { bivarianceHack(props: LayoutProps): ComponentChildren }['bivarianceHack'];

/** One screen of the app. */
export interface RouteDefinition {
  /** A pattern as `href` takes it: `/posts/:slug`, `/docs/*path`, `/docs/:slug.md`. */
  readonly pattern: string;
  readonly component: RouteComponent;
  /**
   * The components around the screen, outermost first: `[Shell, Docs]` renders `Shell > Docs > screen`. The ones two
   * routes have in common, counted from the first, stay mounted when the app moves between them.
   */
  readonly layouts?: readonly LayoutComponent[];
  /** `document.title` while the route is shown. Without it, the title is the one from before the Router. */
  readonly title?: string | ((match: RouteProps) => string);
}

export interface RouterProps {
  /** The routes, in any order: the most specific pattern wins, as on the server. */
  readonly routes: readonly RouteDefinition[];
  /** Shown when no route matches, without layouts. Without it, nothing is rendered. */
  readonly notFound?: ComponentType<RouteProps>;
  /** Moves the focus to the title of the screen when the path changes. Default `true`. */
  readonly focusTitle?: boolean;
  /** Where to find that title, inside the Router. Default `'h1, [data-route-title]'`. */
  readonly titleSelector?: string;
}

export interface NavigateOptions {
  /** Replaces the current history entry instead of adding one. */
  readonly replace?: boolean;
  /** `false` keeps the scroll position. By default the page goes to the element of the fragment, or to the top. */
  readonly scroll?: boolean;
  /** Moves the focus to the title, or not. By default it moves when the path changes, unless `focusTitle` is `false`. */
  readonly focus?: boolean;
}

/** Goes to an address of this site, a path that starts with a single `/`. Anything else throws a `TypeError`. */
export type Navigate = (to: string, options?: NavigateOptions) => void;

/** What `useRouter` returns. */
export interface RouterState extends RouteProps {
  /** The pattern of the current route; `undefined` when none matches. */
  readonly pattern: string | undefined;
  /** The same function on every render. */
  readonly navigate: Navigate;
}

/** The address on screen and how it got there; `options` is missing on the first render and after back or forward. */
interface Entry {
  readonly location: RouteLocation;
  readonly options?: NavigateOptions;
}

const RouterContext = createContext<RouterState | undefined>(undefined);

function currentLocation(): RouteLocation {
  const { pathname, search, hash } = window.location;
  return locationOf(pathname, search, hash);
}

function scrollToTarget(hash: string): void {
  let id = hash.slice(1);
  try {
    id = decodeURIComponent(id);
  } catch {
    // A malformed escape is looked up as written.
  }
  const target = id === '' ? null : document.getElementById(id);
  if (target !== null && typeof target.scrollIntoView === 'function') target.scrollIntoView();
  else if (typeof window.scrollTo === 'function') window.scrollTo(0, 0);
}

function focusFirst(container: Element | null, selector: string): void {
  const title = container?.querySelector<HTMLElement>(selector);
  if (title === null || title === undefined) return;
  if (title.tabIndex < 0 && !title.hasAttribute('tabindex')) title.tabIndex = -1;
  title.focus({ preventScroll: true });
}

/** Sets `document.title` while there is one to set, and puts back the title from before on a route without one and at the end. */
function useDocumentTitle(title: string | undefined, entry: Entry): void {
  const before = useRef(document.title);
  const changed = useRef(false);
  const restore = (): void => {
    if (changed.current) document.title = before.current;
    changed.current = false;
  };
  useLayoutEffect(() => {
    if (title === undefined) return restore();
    document.title = title;
    changed.current = true;
  }, [title, entry]);
  useLayoutEffect(() => restore, []);
}

/**
 * Renders the route of the current address as one Preact tree and follows `navigate`, `Link` and the back and forward
 * buttons without loading the page. Context providers around it are shared by every screen. It runs in the browser
 * only (on a page of the app, inside an island with `hydrate: 'only'`), and there is one per page.
 *
 * Moving between two addresses of the same route keeps its component mounted, with new props, and moving to another
 * route keeps the `layouts` that both start with. The route is rendered inside a `<div data-tupik-router>` with
 * `display: contents`.
 */
export function Router(props: RouterProps): JSX.Element {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error(`pages: <Router> needs a browser DOM; render it on the client, as in an island with { hydrate: 'only' }`);
  }
  const { routes, notFound, focusTitle = true, titleSelector = 'h1, [data-route-title]' } = props;
  const [entry, setEntry] = useState<Entry>(() => ({ location: currentLocation() }));
  const container = useRef<HTMLDivElement>(null);
  const shownPath = useRef<string | undefined>(undefined);
  const unmounted = useRef(false);
  const { location } = entry;

  const compiled = useMemo(() => compileRoutes(routes), [routes]);
  const match = useMemo(() => matchCompiled(compiled, location.pathname), [compiled, location]);

  const navigate = useCallback<Navigate>((to, options = {}) => {
    const next = parseRouteUrl(to);
    // A callback that ends after the Router is gone must not change the address of what replaced it.
    if (unmounted.current) return;
    if (options.replace === true) window.history.replaceState(null, '', next.url);
    else window.history.pushState(null, '', next.url);
    setEntry({ location: next, options });
  }, []);

  useLayoutEffect(() => {
    unmounted.current = false;
    const onPopState = (): void => setEntry({ location: currentLocation() });
    window.addEventListener('popstate', onPopState);
    return () => {
      unmounted.current = true;
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  const routeProps = useMemo<RouteProps>(() => ({ ...location, params: match?.params ?? {} }), [location, match]);
  const state = useMemo<RouterState>(() => ({ ...routeProps, pattern: match?.pattern, navigate }), [routeProps, match, navigate]);

  const title = match?.route.title;
  useDocumentTitle(typeof title === 'function' ? title(routeProps) : title, entry);

  useLayoutEffect(() => {
    const previous = shownPath.current;
    shownPath.current = location.pathname;
    if (previous === undefined) return;
    if (entry.options?.focus ?? (focusTitle && previous !== location.pathname)) focusFirst(container.current, titleSelector);
    // After back and forward the browser restores the position itself.
    if (entry.options !== undefined && entry.options.scroll !== false) scrollToTarget(location.hash);
  }, [entry]);

  // A route component takes RouteProps in either form (see RouteComponent).
  const component = (match?.route.component ?? notFound) as ComponentType<RouteProps> | undefined;
  const screen = component === undefined ? null : h(component, { ...routeProps, key: match?.pattern ?? '' });
  // Only the screen has a key. Preact keeps a layout while the same component is at the same depth, so a key here, or
  // one that depends on the route, would mount the shell again on every navigation.
  const tree = (match?.route.layouts ?? []).reduceRight<ComponentChild>(
    (inner, layout) => h(layout as ComponentType<LayoutProps>, { ...routeProps }, inner),
    screen,
  );
  return h(
    RouterContext.Provider,
    { value: state },
    h(
      'div',
      { ref: container, 'data-tupik-router': '', style: { display: 'contents' } },
      tree,
    ),
  );
}

/** The current route and `navigate`, in any component inside `<Router>`. Throws outside one. */
export function useRouter(): RouterState {
  const state = useContext(RouterContext);
  if (state === undefined) throw new Error('pages: useRouter and <Link> need a <Router> above them');
  return state;
}

export interface LinkProps extends Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'> {
  /** A path of this site (`/posts/olá?page=2`), or any other address, which stays an ordinary link. */
  readonly to: string;
  /** Replaces the current history entry instead of adding one. */
  readonly replace?: boolean;
}

/** Schemes that run code in the page. The URL parser ignores control characters and spaces around and inside them. */
function runsCode(to: string): boolean {
  // eslint-disable-next-line no-control-regex
  return /^(?:javascript|vbscript|data):/i.test(to.replace(/[\u0000- ]/g, ''));
}

/** True for the click a browser would follow in this same tab. */
function isPlainClick(event: TargetedMouseEvent<HTMLAnchorElement>): boolean {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return false;
  const anchor = event.currentTarget;
  if (anchor.hasAttribute('download') || anchor.relList.contains('external')) return false;
  return anchor.target === '' || anchor.target.toLowerCase() === '_self';
}

/**
 * An `<a>` that navigates without loading the page. A click with a modifier key or another button, a `target`, a
 * `download`, `rel="external"` and an `onClick` that calls `preventDefault` are left to the browser, and so is an
 * address that is not a path of this site. Throws outside a `<Router>`.
 */
export function Link({ to, replace, onClick, ...anchor }: LinkProps): JSX.Element {
  const { navigate, url } = useRouter();
  const target = readRouteUrl(to);
  if (target === undefined) return h('a', { ...anchor, onClick, ...(runsCode(to) ? {} : { href: to }) });
  return h('a', {
    ...anchor,
    href: target.url,
    onClick(this: void, event: TargetedMouseEvent<HTMLAnchorElement>) {
      onClick?.call(event.currentTarget as never, event);
      if (!isPlainClick(event)) return;
      event.preventDefault();
      // As in the browser, a link to the current address adds no history entry.
      navigate(target.url, { replace: replace ?? target.url === url });
    },
  });
}
