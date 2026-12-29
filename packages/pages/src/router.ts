import { createContext, h } from 'preact';
import type { AnchorHTMLAttributes, Component, ComponentChild, ComponentChildren, ComponentType, JSX, TargetedFocusEvent, TargetedMouseEvent, TargetedPointerEvent } from 'preact';
import { useCallback, useContext, useLayoutEffect, useMemo, useReducer, useRef, useState } from 'preact/hooks';
import { Boundary, callCollector } from './error-boundary.js';
import type { PatternParams } from './href.js';
import { compileRoutes, locationOf, matchCompiled, parseRouteUrl, readRouteUrl } from './router-match.js';
import type { CompiledRoute, RouteLocation } from './router-match.js';

export { matchPath, matchRoutes, parseRouteUrl } from './router-match.js';
export type { PathMatch, ReadonlySearchParams, RouteLocation, RoutesMatch } from './router-match.js';
export type { PatternParams } from './href.js';
export { ErrorBoundary } from './error-boundary.js';
export type { ErrorBoundaryProps, ErrorFallbackProps } from './error-boundary.js';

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

/**
 * Loads a screen: `() => import('./Post.js')`, whose default export is the component, or a function that resolves to
 * the component itself, for a named export.
 */
export type RouteLoader = () => Promise<RouteComponent | { readonly default: RouteComponent }>;

/** What an `error` component of the Router receives: the props of the current route, the error and `reset`. */
export interface RouteErrorProps extends RouteProps {
  /** What was thrown, which may be anything. */
  readonly error: unknown;
  /** Tries again: renders the screen from its first state, or calls the loader that failed once more. */
  readonly reset: () => void;
}

/** Where an error given to the `onError` of the Router comes from. */
export interface RouteErrorInfo {
  /** The pattern of the route; `undefined` for `notFound`. */
  readonly pattern: string | undefined;
  /** `load` when the `lazy` of the route failed, `render` when the screen, its `loading`, its `title`, its `meta` or a layout threw. */
  readonly phase: 'load' | 'render';
}

/** The document head metadata of a route: the description and robots meta tags and the canonical link. */
export interface RouteMeta {
  /** The content of `<meta name="description">`. */
  readonly description?: string;
  /** The content of `<meta name="robots">`. */
  readonly robots?: string;
  /** The `href` of `<link rel="canonical">`, relative or absolute, as written. */
  readonly canonical?: string;
}

interface RouteOptions {
  /** A pattern as `href` takes it: `/posts/:slug`, `/docs/*path`, `/docs/:slug.md`. */
  readonly pattern: string;
  /**
   * The components around the screen, outermost first: `[Shell, Docs]` renders `Shell > Docs > screen`. The ones two
   * routes have in common, counted from the first, stay mounted when the app moves between them.
   */
  readonly layouts?: readonly LayoutComponent[];
  /** `document.title` while the route is shown. Without it, the title is the one from before the Router. */
  readonly title?: string | ((match: RouteProps) => string);
  /**
   * Metadata for the document head while the route is shown: `description` and `robots` meta tags and a `canonical`
   * link. A field the route leaves out, and a route without `meta`, bring back what the document had before the Router
   * (or remove an element the Router created). An empty string is a value, not an absent field. A function is called
   * with the props of the route, as `title` is, and must return the same metadata for the same props; if it throws, the
   * error goes through the same render path as a `title` that throws.
   */
  readonly meta?: RouteMeta | ((match: RouteProps) => RouteMeta);
  /** Shown inside the layouts while `lazy` loads, instead of the `loading` of the Router. */
  readonly loading?: ComponentType<RouteProps>;
  /** Shown inside the layouts when the screen throws or `lazy` fails, instead of the `error` of the Router. */
  readonly error?: ComponentType<RouteErrorProps>;
}

/** One screen of the app: `component`, or `lazy` to load it the first time it is needed. Never both. */
export type RouteDefinition = RouteOptions &
  ({ readonly component: RouteComponent; readonly lazy?: undefined } | { readonly lazy: RouteLoader; readonly component?: undefined });

export interface RouterProps {
  /** The routes, in any order: the most specific pattern wins, as on the server. */
  readonly routes: readonly RouteDefinition[];
  /** Shown when no route matches, without layouts. Without it, nothing is rendered. */
  readonly notFound?: ComponentType<RouteProps>;
  /** Shown inside the layouts while the screen of a `lazy` route loads. Without it, nothing is rendered there. */
  readonly loading?: ComponentType<RouteProps>;
  /**
   * Shown inside the layouts when a screen, its `loading`, its `title` or its `meta` throws, or its `lazy` fails; when
   * a layout throws it is shown outside the failed layouts. The next navigation clears it. With neither `error` nor
   * `onError`, an error goes to the boundary above the Router, if there is one, or is thrown; with `onError` alone,
   * nothing is rendered. The `tk:navigation-end` of the navigation comes before that error leaves the Router.
   */
  readonly error?: ComponentType<RouteErrorProps>;
  /** The hook for a collector of errors: called once per error of a screen, of a layout or of the load of a screen. */
  readonly onError?: (error: unknown, info: RouteErrorInfo) => void;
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
  /**
   * Loads the screen of a `lazy` route without going there. It does nothing for a route that is loaded or loading, or
   * for an address with no route. A failure is not reported: the navigation loads it again. Throws a `TypeError` for
   * anything but a path of this site, as `navigate` does. The same function on every render.
   */
  readonly prefetch: (to: string) => void;
}

/** The `detail` of `tk:navigation-start`, an event of `window`. */
export interface NavigationStartDetail {
  /** The address before, as path, query and fragment. */
  readonly from: string;
  readonly to: string;
  /** The path of `to`. */
  readonly pathname: string;
  /** The pattern of the route of `to`; `undefined` when none matches. */
  readonly pattern: string | undefined;
  readonly trigger: 'push' | 'replace' | 'popstate';
}

/** The `detail` of `tk:navigation-end`, which follows every `tk:navigation-start` exactly once. */
export interface NavigationEndDetail extends Omit<NavigationStartDetail, 'trigger'> {
  /** `cancelled` when another navigation, or the unmount of the Router, came before the screen was ready. */
  readonly status: 'loaded' | 'error' | 'cancelled';
}

declare global {
  interface WindowEventMap {
    'tk:navigation-start': CustomEvent<NavigationStartDetail>;
    'tk:navigation-end': CustomEvent<NavigationEndDetail>;
  }
}

/** The address on screen and how it got there. */
interface Entry {
  readonly location: RouteLocation;
  /** Missing on the first render and after back or forward. */
  readonly options?: NavigateOptions;
  /** False on the first render only. */
  readonly moved: boolean;
}

/** The navigation that has started and not ended. */
interface PendingNavigation {
  /** The address whose screen ends it: a move to a fragment meanwhile changes it. */
  location: RouteLocation;
  readonly detail: Omit<NavigationStartDetail, 'trigger'>;
}

/** The screen of a `lazy` route, loading or loaded. One that fails leaves the map, so the next need loads it again. */
interface LazyScreen {
  component?: RouteComponent;
  /** A navigation waits for it, or did: its failure is reported, unlike the one of a prefetch. */
  wanted: boolean;
  /** Never rejects. */
  readonly done: Promise<{ readonly error: unknown } | undefined>;
}

interface LoadFailure {
  readonly entry: Entry;
  readonly pattern: string | undefined;
  readonly error: unknown;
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

/** Reads a route list for the Router: `compileRoutes`, and each route has one way to get its screen. */
function compileScreens(routes: readonly RouteDefinition[]): CompiledRoute<RouteDefinition>[] {
  for (const { pattern, component, lazy } of routes) {
    const name = `pages: route ${JSON.stringify(pattern)}`;
    if (component !== undefined && lazy !== undefined) throw new TypeError(`${name} has both \`component\` and \`lazy\`; keep one`);
    if (component === undefined && lazy === undefined) throw new TypeError(`${name} needs a \`component\` or a \`lazy\``);
    if (lazy !== undefined && typeof lazy !== 'function') throw new TypeError(`${name} needs a function in \`lazy\`, such as () => import('./Screen.js')`);
  }
  return compileRoutes(routes);
}

/** The component a loader resolved to: itself, or the default export of a module. */
function screenOf(pattern: string, loaded: Awaited<ReturnType<RouteLoader>>): RouteComponent {
  const found: unknown = typeof loaded === 'function' ? loaded : (loaded as { readonly default?: unknown } | null | undefined)?.default;
  if (typeof found === 'function') return found as RouteComponent;
  throw new TypeError(`pages: the \`lazy\` of route ${JSON.stringify(pattern)} must resolve to a component or to a module with one as its default export`);
}

function announce<Type extends 'tk:navigation-start' | 'tk:navigation-end'>(type: Type, detail: WindowEventMap[Type]['detail']): void {
  window.dispatchEvent(new CustomEvent(type, { detail }));
}

interface ScreenBoundaryProps {
  readonly resetKey: unknown;
  readonly onCatch: (error: unknown) => boolean;
  readonly show: (error: unknown, reset: () => void) => ComponentChild;
  readonly children?: ComponentChildren;
}

/** A boundary of the Router: the Router decides what an error of the tree does. */
class ScreenBoundary extends Boundary<ScreenBoundaryProps> {
  protected override caught(error: unknown): boolean {
    return this.props.onCatch(error);
  }

  protected override fallback(error: unknown): ComponentChildren {
    return this.props.show(error, this.reset);
  }
}

/** Throws the error of a loader while rendering, so it goes where the error of a screen would. */
function Rethrow({ error }: { readonly error: unknown }): never {
  throw error;
}

interface HeadFieldSpec {
  readonly field: keyof RouteMeta;
  readonly selector: string;
  readonly tag: 'meta' | 'link';
  readonly keyAttribute: 'name' | 'rel';
  readonly keyValue: string;
  readonly valueAttribute: 'content' | 'href';
}

const HEAD_FIELDS: readonly HeadFieldSpec[] = [
  { field: 'description', selector: 'meta[name="description"]', tag: 'meta', keyAttribute: 'name', keyValue: 'description', valueAttribute: 'content' },
  { field: 'robots', selector: 'meta[name="robots"]', tag: 'meta', keyAttribute: 'name', keyValue: 'robots', valueAttribute: 'content' },
  { field: 'canonical', selector: 'link[rel="canonical"]', tag: 'link', keyAttribute: 'rel', keyValue: 'canonical', valueAttribute: 'href' },
];

interface HeadFieldBaseline {
  readonly existed: boolean;
  readonly value: string | null;
  readonly element: Element | null;
}

interface HeadBaseline {
  readonly title: string;
  readonly fields: Record<keyof RouteMeta, HeadFieldBaseline>;
}

function readHeadField(spec: HeadFieldSpec): HeadFieldBaseline {
  const element = document.head.querySelector(spec.selector);
  if (element === null) return { existed: false, value: null, element: null };
  return { existed: true, value: element.getAttribute(spec.valueAttribute), element };
}

function readHeadBaseline(): HeadBaseline {
  const fields: Record<keyof RouteMeta, HeadFieldBaseline> = {
    description: { existed: false, value: null, element: null },
    robots: { existed: false, value: null, element: null },
    canonical: { existed: false, value: null, element: null },
  };
  for (const spec of HEAD_FIELDS) fields[spec.field] = readHeadField(spec);
  return { title: document.title, fields };
}

/**
 * Applies `document.title` and the metadata of a route to the document head in one layout effect, and puts back what
 * the document had before on a field a route leaves out and at the end. A `skip` leaves the head as it was, for an
 * error in `title` or `meta` that has not left the Router yet.
 */
function useDocumentHead(title: string | undefined, meta: RouteMeta | undefined, entry: Entry, skip = false): void {
  const captured = useRef<HeadBaseline | undefined>(undefined);
  if (captured.current === undefined) captured.current = readHeadBaseline();
  const before = captured.current;
  const titleChanged = useRef(false);
  const changed = useRef<Record<keyof RouteMeta, boolean>>({ description: false, robots: false, canonical: false });

  const restoreField = (spec: HeadFieldSpec): void => {
    const original = before.fields[spec.field];
    if (original.existed) {
      const found = document.head.querySelector(spec.selector);
      const element =
        original.element !== null && original.element.isConnected && original.element.parentNode === document.head ? original.element : found;
      if (element !== null) {
        if (original.value === null) element.removeAttribute(spec.valueAttribute);
        else element.setAttribute(spec.valueAttribute, original.value);
      }
    } else {
      document.head.querySelector(spec.selector)?.remove();
    }
    changed.current[spec.field] = false;
  };

  const applyField = (spec: HeadFieldSpec, value: string): void => {
    let element = document.head.querySelector(spec.selector);
    if (element === null) {
      element = document.createElement(spec.tag);
      element.setAttribute(spec.keyAttribute, spec.keyValue);
      document.head.appendChild(element);
    }
    element.setAttribute(spec.valueAttribute, value);
    const original = before.fields[spec.field];
    changed.current[spec.field] = !(original.existed && original.value === value);
  };

  const restore = (): void => {
    if (titleChanged.current) document.title = before.title;
    titleChanged.current = false;
    for (const spec of HEAD_FIELDS) {
      if (changed.current[spec.field]) restoreField(spec);
    }
  };

  useLayoutEffect(() => {
    if (skip) return;
    if (title === undefined) {
      if (titleChanged.current) document.title = before.title;
      titleChanged.current = false;
    } else {
      document.title = title;
      titleChanged.current = true;
    }
    for (const spec of HEAD_FIELDS) {
      const value = meta?.[spec.field];
      if (value === undefined) {
        if (changed.current[spec.field]) restoreField(spec);
      } else {
        applyField(spec, value);
      }
    }
  }, [title, meta?.description, meta?.robots, meta?.canonical, entry, skip]);
  useLayoutEffect(() => restore, []);
}

/**
 * Renders the route of the current address as one Preact tree and follows `navigate`, `Link` and the back and forward
 * buttons without loading the page. Context providers around it are shared by every screen. It runs in the browser
 * only (on a page of the app, inside an island with `hydrate: 'only'`), and there is one per page.
 *
 * Moving between two addresses of the same route keeps its component mounted, with new props, and moving to another
 * route keeps the `layouts` that both start with. The screen of a `lazy` route is loaded once per Router. The route is
 * rendered inside a `<div data-tupik-router>` with `display: contents`.
 *
 * Every navigation to another path or query dispatches `tk:navigation-start` and then `tk:navigation-end` on `window`.
 * The first render does not, and neither does a move to a fragment.
 */
export function Router(props: RouterProps): JSX.Element {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    throw new Error(`pages: <Router> needs a browser DOM; render it on the client, as in an island with { hydrate: 'only' }`);
  }
  const { routes, notFound, focusTitle = true, titleSelector = 'h1, [data-route-title]' } = props;
  const [entry, setEntry] = useState<Entry>(() => ({ location: currentLocation(), moved: false }));
  const [failed, setFailed] = useState<LoadFailure | undefined>(undefined);
  const [revision, redraw] = useReducer<number, void>((count) => count + 1, 0);
  const container = useRef<HTMLDivElement>(null);
  /** The entry whose path the focus rule compares with the next one; updated even while the screen loads. */
  const trackedEntry = useRef<Entry | undefined>(undefined);
  /** Whether the tracked entry was still loading when its effect last ran. */
  const trackedWaiting = useRef(false);
  /** Whether the current entry should take the focus when its screen is ready. */
  const focusFor = useRef<{ readonly entry: Entry; readonly focus: boolean } | undefined>(undefined);
  /** Set when a render of the ready screen failed, so a retry that works puts the focus on its title. */
  const recoveryFocus = useRef<{ readonly entry: Entry; readonly focus: boolean } | undefined>(undefined);
  /** A screen error caught for the entry, and whether the screen was still loading. */
  const screenCaught = useRef<{ readonly entry: Entry; readonly waiting: boolean } | undefined>(undefined);
  /** A layout error caught for the entry; it stays until a retry or another navigation. */
  const layoutCaught = useRef<Entry | undefined>(undefined);
  const focusedEntry = useRef<Entry | undefined>(undefined);
  const scrolledEntry = useRef<Entry | undefined>(undefined);
  const unmounted = useRef(false);
  const screens = useRef(new Map<string, LazyScreen>());
  /** The last address asked for, ahead of `entry` until the next render. */
  const latest = useRef(entry.location);
  const pending = useRef<PendingNavigation | undefined>(undefined);
  const { location } = entry;

  const compiled = useMemo(() => compileScreens(routes), [routes]);
  const match = useMemo(() => matchCompiled(compiled, location.pathname), [compiled, location]);
  // What the functions below, made once, read of the last render.
  const now = useRef({ compiled, onError: props.onError });
  now.current = { compiled, onError: props.onError };

  /** The screen of a lazy route, calling its loader unless it is loaded or loading. */
  const load = useCallback((pattern: string, lazy: RouteLoader): LazyScreen => {
    const known = screens.current.get(pattern);
    if (known !== undefined) return known;
    const screen: LazyScreen = {
      wanted: false,
      // Called inside the promise, so a loader that throws fails as one that rejects.
      done: new Promise<Awaited<ReturnType<RouteLoader>>>((resolve) => resolve(lazy())).then(
        (loaded) => {
          screen.component = screenOf(pattern, loaded);
          return undefined;
        },
      ).catch((error: unknown) => {
        screens.current.delete(pattern);
        const { onError } = now.current;
        if (screen.wanted && !unmounted.current && onError !== undefined) callCollector(() => onError(error, { pattern, phase: 'load' }));
        return { error };
      }),
    };
    screens.current.set(pattern, screen);
    return screen;
  }, []);

  /** Ends the pending navigation if the screen of `at` is the one it waits for. */
  const finish = useCallback((status: NavigationEndDetail['status'], at: RouteLocation): void => {
    const ending = pending.current;
    if (ending === undefined || ending.location !== at) return;
    pending.current = undefined;
    announce('tk:navigation-end', { ...ending.detail, status });
  }, []);

  const move = useCallback((next: Entry, trigger: NavigationStartDetail['trigger']): void => {
    const from = latest.current;
    const to = next.location;
    latest.current = to;
    setEntry(next);
    if (from.url.slice(0, from.url.length - from.hash.length) === to.url.slice(0, to.url.length - to.hash.length)) {
      if (pending.current !== undefined) pending.current.location = to;
      return;
    }
    if (pending.current !== undefined) finish('cancelled', pending.current.location);
    // A listener of that event went somewhere else: this navigation is over before it started.
    if (latest.current !== to) return;
    const detail = { from: from.url, to: to.url, pathname: to.pathname, pattern: matchCompiled(now.current.compiled, to.pathname)?.pattern };
    pending.current = { location: to, detail };
    announce('tk:navigation-start', { ...detail, trigger });
  }, []);

  const navigate = useCallback<Navigate>((to, options = {}) => {
    const next = parseRouteUrl(to);
    // A callback that ends after the Router is gone must not change the address of what replaced it.
    if (unmounted.current) return;
    const replace = options.replace === true;
    if (replace) window.history.replaceState(null, '', next.url);
    else window.history.pushState(null, '', next.url);
    move({ location: next, options, moved: true }, replace ? 'replace' : 'push');
  }, []);

  const prefetch = useCallback((to: string): void => {
    const target = matchCompiled(now.current.compiled, parseRouteUrl(to).pathname);
    if (target?.route.lazy !== undefined && !unmounted.current) load(target.pattern, target.route.lazy);
  }, []);

  useLayoutEffect(() => {
    unmounted.current = false;
    const onPopState = (): void => move({ location: currentLocation(), moved: true }, 'popstate');
    window.addEventListener('popstate', onPopState);
    return () => {
      unmounted.current = true;
      window.removeEventListener('popstate', onPopState);
      // Whoever drew a progress bar at the start still has to take it away.
      if (pending.current !== undefined) finish('cancelled', pending.current.location);
    };
  }, []);

  const routeProps = useMemo<RouteProps>(() => ({ ...location, params: match?.params ?? {} }), [location, match]);
  const state = useMemo<RouterState>(
    () => ({ ...routeProps, pattern: match?.pattern, navigate, prefetch }),
    [routeProps, match, navigate, prefetch],
  );

  const titleSource = match?.route.title;
  const metaSource = match?.route.meta;
  let titleValue: string | undefined;
  let metaValue: RouteMeta | undefined;
  let titleThrown = false;
  let titleError: unknown = undefined;
  try {
    titleValue = typeof titleSource === 'function' ? titleSource(routeProps) : titleSource;
    metaValue = typeof metaSource === 'function' ? metaSource(routeProps) : metaSource;
  } catch (error) {
    titleThrown = true;
    titleError = error;
  }
  useDocumentHead(titleValue, metaValue, entry, titleThrown);

  const route = match?.route;
  const pattern = match?.pattern;
  const lazy = route?.lazy;
  const component = lazy === undefined ? (route?.component ?? notFound) : pattern === undefined ? undefined : screens.current.get(pattern)?.component;
  // A failure belongs to one navigation: the next one, to the same address too, tries again.
  const failure = lazy !== undefined && component === undefined && failed?.entry === entry && failed.pattern === pattern ? failed : undefined;
  const waiting = lazy !== undefined && component === undefined && failure === undefined;
  const screenResetKey = useMemo(() => ({ entry, waiting }), [entry, waiting]);

  const onError = props.onError;
  const fallback = route?.error ?? props.error;
  const canCatch = fallback !== undefined || onError !== undefined;

  /** Makes a successful retry put the focus on the title, unless the navigation or focusTitle turns it off. */
  const armRecoveryFocus = (): void => {
    focusedEntry.current = undefined;
    recoveryFocus.current = { entry, focus: entry.options?.focus ?? focusTitle };
  };

  /** Records an error of the current render, ends its navigation and hands it to the collector once. */
  const noteCaught = (error: unknown, layer: 'screen' | 'layout'): boolean => {
    finish('error', location);
    if (onError !== undefined) callCollector(() => onError(error, { pattern, phase: 'render' }));
    if (canCatch) {
      if (layer === 'screen') screenCaught.current = { entry, waiting };
      else layoutCaught.current = entry;
      if (!waiting) armRecoveryFocus();
    }
    return canCatch;
  };

  const showError = (error: unknown, reset: () => void): ComponentChild =>
    fallback === undefined ? null : h(fallback, { ...routeProps, error, reset });
  const retryBoundary = (reset: () => void): (() => void) => () => {
    screenCaught.current = undefined;
    layoutCaught.current = undefined;
    armRecoveryFocus();
    reset();
    redraw();
  };
  const showWithRetry = (error: unknown, reset: () => void): ComponentChild => showError(error, retryBoundary(reset));
  const resetFailure = (): void => {
    screenCaught.current = undefined;
    layoutCaught.current = undefined;
    armRecoveryFocus();
    setFailed(undefined);
  };

  useLayoutEffect(() => {
    if (!waiting || titleThrown || lazy === undefined || pattern === undefined) return;
    let current = true;
    const screen = load(pattern, lazy);
    screen.wanted = true;
    void screen.done.then((result) => {
      // Another navigation came first: what loaded stays for later, and the screen on show is not touched.
      if (!current) return;
      if (result === undefined) redraw();
      else setFailed({ entry, pattern, error: result.error });
    });
    return () => {
      current = false;
    };
  }, [entry, pattern, titleThrown, waiting]);

  useLayoutEffect(() => {
    if (trackedEntry.current !== entry) {
      const previous = trackedEntry.current;
      const previousPath = previous?.location.pathname;
      const inherited =
        previous !== undefined && previousPath === location.pathname && trackedWaiting.current && focusFor.current?.entry === previous
          ? focusFor.current.focus
          : undefined;
      const explicit = entry.options?.focus;
      focusFor.current = {
        entry,
        focus: entry.moved && (explicit ?? inherited ?? (focusTitle && previousPath !== undefined && previousPath !== location.pathname)),
      };
      trackedEntry.current = entry;
      if (recoveryFocus.current?.entry !== entry) recoveryFocus.current = undefined;
    }
    trackedWaiting.current = waiting;
    if (waiting) return;
    const screenError = screenCaught.current?.entry === entry && screenCaught.current.waiting === waiting;
    const layoutError = layoutCaught.current === entry;
    const caught = screenError || layoutError;
    // The title takes the focus when the screen is there, which after a failed load or a retry that works is when it arrives.
    if (failure === undefined && !caught && focusedEntry.current !== entry) {
      const wanted =
        (focusFor.current?.entry === entry && focusFor.current.focus) ||
        (recoveryFocus.current?.entry === entry && recoveryFocus.current.focus);
      if (wanted) focusFirst(container.current, titleSelector);
      focusedEntry.current = entry;
      if (recoveryFocus.current?.entry === entry) recoveryFocus.current = undefined;
    }
    // After back and forward the browser restores the position itself.
    if (scrolledEntry.current !== entry) {
      scrolledEntry.current = entry;
      if (entry.options !== undefined && entry.options.scroll !== false) scrollToTarget(location.hash);
    }
    finish(failure === undefined && !caught ? 'loaded' : 'error', location);
  }, [entry, waiting, failure, revision]);

  let screen: ComponentChild = null;
  if (titleThrown) {
    screen = h(Rethrow, { error: titleError });
  } else if (waiting) {
    const loading = route?.loading ?? props.loading;
    if (loading !== undefined) screen = h(loading, { ...routeProps });
  } else if (failure !== undefined) {
    // With nobody to show it or to be told, the error goes up instead of leaving an empty screen.
    screen = canCatch ? showError(failure.error, resetFailure) : h(Rethrow, { error: failure.error });
  } else if (component !== undefined) {
    // A route component takes RouteProps in either form (see RouteComponent).
    screen = h(component as ComponentType<RouteProps>, { ...routeProps });
  }
  const guarded = h(
    ScreenBoundary,
    { key: pattern ?? '', resetKey: screenResetKey, onCatch: (error: unknown): boolean => noteCaught(error, 'screen'), show: showWithRetry },
    screen,
  );
  // Only the boundary of the screen has a key. Preact keeps a layout while the same component is at the same depth, so a
  // key here, or one that depends on the route, would mount the shell again on every navigation.
  const tree = (route?.layouts ?? []).reduceRight<ComponentChild>(
    (inner, layout) => h(layout as ComponentType<LayoutProps>, { ...routeProps }, inner),
    guarded,
  );
  // A layout that throws is caught here, outside the layouts that failed; with nobody to show or report it, it goes up.
  const bounded = h(
    ScreenBoundary,
    { resetKey: entry, onCatch: (error: unknown): boolean => noteCaught(error, 'layout'), show: showWithRetry },
    tree,
  );
  return h(
    RouterContext.Provider,
    { value: state },
    h(
      'div',
      { ref: container, 'data-tupik-router': '', style: { display: 'contents' } },
      bounded,
    ),
  );
}

/** The current route, `navigate` and `prefetch`, in any component inside `<Router>`. Throws outside one. */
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
  /** Loads the screen of a `lazy` route when the pointer or the focus reaches the link. Default `true`. */
  readonly prefetch?: boolean;
}

/** Schemes that run code in the page. The URL parser ignores control characters and spaces around and inside them. */
function runsCode(to: string): boolean {
  // eslint-disable-next-line no-control-regex
  return /^(?:javascript|vbscript|data):/i.test(to.replace(/[\u0000- ]/g, ''));
}

/** False for a link the browser opens elsewhere or downloads. */
function staysInTab(anchor: HTMLAnchorElement): boolean {
  if (anchor.hasAttribute('download') || anchor.relList.contains('external')) return false;
  return anchor.target === '' || anchor.target.toLowerCase() === '_self';
}

/** True for the click a browser would follow in this same tab. */
function isPlainClick(event: TargetedMouseEvent<HTMLAnchorElement>): boolean {
  if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return false;
  return staysInTab(event.currentTarget);
}

/**
 * An `<a>` that navigates without loading the page. A click with a modifier key or another button, a `target`, a
 * `download`, `rel="external"` and an `onClick` that calls `preventDefault` are left to the browser, and so is an
 * address that is not a path of this site. Unless `prefetch` is `false`, pointing at the link or focusing it loads the
 * screen of a `lazy` route. Throws outside a `<Router>`.
 */
export function Link({ to, replace, prefetch = true, onClick, onPointerEnter, onFocus, ...anchor }: LinkProps): JSX.Element {
  const { navigate, prefetch: load, url } = useRouter();
  const target = readRouteUrl(to);
  if (target === undefined) return h('a', { ...anchor, onClick, onPointerEnter, onFocus, ...(runsCode(to) ? {} : { href: to }) });
  const prepare = (link: HTMLAnchorElement): void => {
    if (prefetch && staysInTab(link)) load(target.url);
  };
  return h('a', {
    ...anchor,
    href: target.url,
    onPointerEnter(this: void, event: TargetedPointerEvent<HTMLAnchorElement>) {
      onPointerEnter?.call(event.currentTarget as never, event);
      prepare(event.currentTarget);
    },
    onFocus(this: void, event: TargetedFocusEvent<HTMLAnchorElement>) {
      onFocus?.call(event.currentTarget as never, event);
      prepare(event.currentTarget);
    },
    onClick(this: void, event: TargetedMouseEvent<HTMLAnchorElement>) {
      onClick?.call(event.currentTarget as never, event);
      if (!isPlainClick(event)) return;
      event.preventDefault();
      // As in the browser, a link to the current address adds no history entry.
      navigate(target.url, { replace: replace ?? target.url === url });
    },
  });
}
