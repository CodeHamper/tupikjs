import type { Access, StandardSchemaV1, TupikContext } from '@tupik/core';
import { h } from 'preact';
import type { ComponentChildren, ComponentType } from 'preact';
import { validatePageHead } from './render.js';
import type { PageHead } from './render.js';

/** Props a page component receives: the loader output after the props schema cut it. */
export type PageProps<TSchema extends StandardSchemaV1 | undefined> = TSchema extends StandardSchemaV1<unknown, infer TOut>
  ? TOut
  : Record<string, never>;

/** Input type of a Standard Schema: what the loader must return before the cut. */
type InputOf<T extends StandardSchemaV1> = T extends StandardSchemaV1<infer I, unknown> ? I : never;

/** Context a loader sees: the request context of the GET route that serves the page. */
export type PageContext = TupikContext<Record<string, unknown>, { params: Record<string, string>; query: Record<string, string> }>;

/** What a loader may return: the page data, or a Response (redirect, 404) that replaces the page. */
export type LoaderResult<TData> = TData | Response;

/** Output type of a Standard Schema. */
type OutputOf<T extends StandardSchemaV1> = T extends StandardSchemaV1<unknown, infer O> ? O : never;

/** Result of a rejected form post, as the page component receives it in `form`. */
export interface FormState {
  /** Messages by field name; `_form` holds the ones that belong to no field. */
  readonly errors: Readonly<Record<string, readonly string[]>>;
  /** The submitted text fields, to fill the form again. Fields the input schema marks `secret` are never echoed. */
  readonly values: Readonly<Record<string, string>>;
  /** Name of the rejected action when it is one of the page `actions`; absent for the single `action`. */
  readonly action?: string;
}

/** Extra props every page component receives besides its data. */
export interface PageExtras {
  /** Set when the page is rendered again after a rejected form post. */
  readonly form?: FormState;
  /** With `createPages({ i18n })`: the locale the page is rendered in. A prop of the same name from the loader wins. */
  readonly locale?: string;
}

const ACTION_ERROR = Symbol.for('tupik.pages.actionError');

/** What `actionError` returns: renders the page again with these messages. */
export interface ActionError {
  readonly [ACTION_ERROR]: true;
  readonly status: number;
  readonly errors: Readonly<Record<string, readonly string[]>>;
}

/** Rejects a post from inside `handle` (a taken email, a wrong code): the page renders again with the messages, status 422 by default. */
export function actionError(errors: Readonly<Record<string, string | readonly string[]>>, status = 422): ActionError {
  const list: Record<string, readonly string[]> = {};
  for (const [field, value] of Object.entries(errors)) list[field] = typeof value === 'string' ? [value] : value;
  return Object.freeze({ [ACTION_ERROR]: true as const, status, errors: Object.freeze(list) });
}

/** True for a value `actionError` returned. */
export function isActionError(value: unknown): value is ActionError {
  return typeof value === 'object' && value !== null && (value as Record<symbol, unknown>)[ACTION_ERROR] === true;
}

/**
 * The form a page accepts: a POST to the page URL. The body (urlencoded or multipart) is size-limited, checked for
 * a same-origin `Origin` and validated against `input` before `handle` runs. A rejected post renders the page again
 * with `form`; a handled one should answer with a redirect (post, redirect, get), which is the default when `handle`
 * returns nothing.
 */
export interface PageAction<TInput extends StandardSchemaV1 = StandardSchemaV1> {
  /** Schema of the form fields. Mark fields such as passwords `secret` with `classify`: they are never echoed back. */
  readonly input: TInput;
  /** Who may post. Defaults to the page `access`. */
  readonly access?: Access<Record<string, unknown>, never, unknown>;
  // Method syntax on purpose: a page with a narrow input still fits `PageDefinition`.
  handle(ctx: PageContext, input: OutputOf<TInput>): Response | ActionError | void | Promise<Response | ActionError | void>;
}

/** Input schemas of the named actions of a page, by action name. */
export type ActionInputs = Readonly<Record<string, StandardSchemaV1>>;

/**
 * Several forms on one page, by name: a POST to the page URL with `?action=<name>` runs that action, with the same
 * checks and the same results as `action`. Every action of a page shares one `access` rule, because they share the
 * POST route; a rejected post renders the page again with `form.action` set to the name.
 */
export type PageActions<TInputs extends ActionInputs = ActionInputs> = { readonly [K in keyof TInputs]: PageAction<TInputs[K]> };

/** Static generation: `true` for a page without parameters, or the parameter sets of a dynamic page. */
export type Prerender = boolean | (() => readonly Record<string, string>[] | Promise<readonly Record<string, string>[]>);

/**
 * What an incremental build (`tupikPages({ incremental })`) compares to decide whether a prerendered page can be
 * reused: a string that changes whenever what the page shows changes, or a function that gives it for one parameter
 * set (with i18n, `locale` is among the parameters). Return `undefined` for a page that must always render.
 */
export type PrerenderKey = string | ((params: Readonly<Record<string, string>>) => string | undefined | Promise<string | undefined>);

/**
 * How long a shared cache (browser, CDN) may keep the rendered page. Only a page with `access: 'public'` sends the
 * header: every other page ignores the option, since its HTML belongs to one caller.
 */
export interface PageCache {
  /** Seconds the response stays fresh: `max-age`. A whole number from zero up. */
  readonly maxAge: number;
  /** Seconds a cache may serve the stale response while it fetches a new one: `stale-while-revalidate`. */
  readonly staleWhileRevalidate?: number;
}

interface PageBase {
  /** Who may open the page. Checked before the loader runs, like any Tupik route. */
  readonly access: Access<Record<string, unknown>, never, unknown>;
  /** Document title, plain or from the props. */
  readonly title?: string | ((props: never) => string);
  /** `<head>` tags and `<html>` attributes, plain or from the props. */
  readonly head?: PageHead | ((props: never) => PageHead);
  /** Render to a static HTML file at build time (public pages only). */
  readonly prerender?: Prerender;
  /** `Cache-Control: public, max-age=...` on the rendered page; ignored unless `access` is `'public'`. See `PageCache`. */
  readonly cache?: PageCache;
  /**
   * Only read by an incremental build (`tupikPages({ incremental })`), for a page with `prerender`: the build reuses
   * the HTML it wrote last time while this key, the server bundle and the client assets stay the same, and does not
   * run the loader. The key has to stand for everything the page shows that is not in the bundle: the data its
   * loader reads (a content hash, an `updatedAt`, a revision id), and anything it takes from the environment or the
   * clock. A page without it always renders. See `PrerenderKey`.
   */
  readonly prerenderKey?: PrerenderKey;
}

/** A page with data: the loader output passes through `props`, which keeps only declared fields and drops `secret` ones. */
export interface DataPage<
  TSchema extends StandardSchemaV1,
  TInput extends StandardSchemaV1 = StandardSchemaV1,
  TActions extends ActionInputs = ActionInputs,
> extends PageBase {
  /** Form posted to this page; see `PageAction`. */
  readonly action?: PageAction<TInput>;
  /** Named forms posted to this page with `?action=<name>`; see `PageActions`. */
  readonly actions?: PageActions<TActions>;
  readonly props: TSchema;
  readonly load: (ctx: PageContext) => LoaderResult<InputOf<TSchema>> | Promise<LoaderResult<InputOf<TSchema>>>;
  readonly component: ComponentType<PageProps<TSchema> & PageExtras>;
  readonly title?: string | ((props: PageProps<TSchema>) => string);
  readonly head?: PageHead | ((props: PageProps<TSchema>) => PageHead);
}

/** A page without data: nothing to cut, so no props schema. */
export interface StaticPage<TInput extends StandardSchemaV1 = StandardSchemaV1, TActions extends ActionInputs = ActionInputs> extends PageBase {
  /** Form posted to this page; see `PageAction`. */
  readonly action?: PageAction<TInput>;
  /** Named forms posted to this page with `?action=<name>`; see `PageActions`. */
  readonly actions?: PageActions<TActions>;
  readonly props?: undefined;
  readonly load?: undefined;
  readonly component: ComponentType<PageExtras>;
  readonly title?: string;
  readonly head?: PageHead | (() => PageHead);
}

export type PageDefinition = DataPage<StandardSchemaV1> | StaticPage;

const PAGE = Symbol.for('tupik.page');

/** Marked page definition, as `definePage` returns it. */
export type Page<T extends PageDefinition = PageDefinition> = T & { readonly [PAGE]: true };

/**
 * Declares a page. `access` is required; a page that loads data must declare `props`, the schema its loader output
 * is cut to before the component (and any island) sees it.
 */
export function definePage<
  TSchema extends StandardSchemaV1,
  TInput extends StandardSchemaV1 = StandardSchemaV1,
  TActions extends ActionInputs = ActionInputs,
>(page: DataPage<TSchema, TInput, TActions>): Page<DataPage<TSchema, TInput, TActions>>;
export function definePage<TInput extends StandardSchemaV1 = StandardSchemaV1, TActions extends ActionInputs = ActionInputs>(
  page: StaticPage<TInput, TActions>,
): Page<StaticPage<TInput, TActions>>;
export function definePage(page: PageDefinition): Page {
  if (page === null || typeof page !== 'object') throw new TypeError('definePage: pass the page definition object');
  if (page.access === undefined) throw new TypeError('definePage: `access` is required (use "public" for an open page)');
  if (typeof page.component !== 'function') throw new TypeError('definePage: `component` must be a Preact component');
  if (page.prerender !== undefined && page.prerender !== false && page.access !== 'public') {
    throw new TypeError('definePage: only a public page can be prerendered; a static file has no access check');
  }
  if (page.action !== undefined && (typeof page.action.handle !== 'function' || page.action.input === undefined)) {
    throw new TypeError('definePage: `action` needs an `input` schema and a `handle` function');
  }
  if (page.actions !== undefined) validateActions(page.actions);
  if (page.cache !== undefined) validateCache(page.cache);
  if (page.prerenderKey !== undefined && typeof page.prerenderKey !== 'function' && (typeof page.prerenderKey !== 'string' || page.prerenderKey === '')) {
    throw new TypeError('definePage: `prerenderKey` must be a string that is not empty, or a function that returns one for a parameter set');
  }
  if (page.load !== undefined && page.props === undefined) {
    throw new TypeError('definePage: a page with `load` must declare `props`, the schema the loader output is cut to');
  }
  if (page.head !== undefined && typeof page.head !== 'function') validatePageHead(page.head, 'definePage', 'page');
  return Object.freeze({ ...page, [PAGE]: true as const });
}

function validateCache(cache: unknown): void {
  if (typeof cache !== 'object' || cache === null) {
    throw new TypeError('definePage: `cache` must be an object such as { maxAge: 300 }');
  }
  const { maxAge, staleWhileRevalidate } = cache as { readonly maxAge?: unknown; readonly staleWhileRevalidate?: unknown };
  if (!isSeconds(maxAge)) throw new TypeError('definePage: `cache.maxAge` must be a whole number of seconds, zero or more');
  if (staleWhileRevalidate !== undefined && !isSeconds(staleWhileRevalidate)) {
    throw new TypeError('definePage: `cache.staleWhileRevalidate` must be a whole number of seconds, zero or more');
  }
}

function isSeconds(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/** A name that needs no escaping in `?action=<name>`. */
const ACTION_NAME = /^[A-Za-z0-9_-]+$/;

function validateActions(actions: unknown): void {
  if (typeof actions !== 'object' || actions === null || Array.isArray(actions)) {
    throw new TypeError('definePage: `actions` must be an object of named actions, such as { save: { input, handle } }');
  }
  const entries = Object.entries(actions as Record<string, unknown>);
  if (entries.length === 0) throw new TypeError('definePage: `actions` needs at least one named action');
  for (const [name, action] of entries) {
    if (!ACTION_NAME.test(name)) {
      throw new TypeError(`definePage: "${name}" is not a valid action name; use letters, digits, _ and -`);
    }
    const candidate = action as { readonly input?: unknown; readonly handle?: unknown } | null;
    if (typeof candidate !== 'object' || candidate === null || typeof candidate.handle !== 'function' || candidate.input === undefined) {
      throw new TypeError(`definePage: the action "${name}" needs an \`input\` schema and a \`handle\` function`);
    }
  }
}

/** True for a value `definePage` returned. */
export function isPage(value: unknown): value is Page {
  return typeof value === 'object' && value !== null && (value as Record<symbol, unknown>)[PAGE] === true;
}

const LAYOUT = Symbol.for('tupik.layout');
const LAYOUT_HEAD = Symbol.for('tupik.layoutHead');

/** What a layout knows about the page it wraps. */
export interface LayoutPage {
  /** Document title, after the page `title` and the site default are applied. */
  readonly title: string;
  /** Request path, such as `/users/7`. */
  readonly path: string;
  /** Route parameters of the page. */
  readonly params: Record<string, string>;
  /** Loader output after the props schema cut; `{}` for a page without data. */
  readonly props: Record<string, unknown>;
  /** With `createPages({ i18n })`: the locale the page is rendered in. Absent without i18n. */
  readonly locale?: string;
}

/** Props of a layout component. */
export interface LayoutProps {
  readonly children?: ComponentChildren;
  readonly page: LayoutPage;
}

/** Options of `defineLayout`. */
export interface LayoutOptions {
  /** Head tags contributed by the layout; a function receives the same page context as the component. */
  readonly head?: PageHead | ((page: LayoutPage) => PageHead);
}

/** Layout component, as `defineLayout` returns it. */
export type Layout = ComponentType<LayoutProps> & {
  readonly [LAYOUT]: true;
  /** Head tags contributed by this layout; `defineLayout` sets it when options provide `head`. */
  readonly [LAYOUT_HEAD]?: PageHead | ((page: LayoutPage) => PageHead);
};

/**
 * Declares the layout of a folder: default-export it from `_layout.tsx` and it wraps every page in that folder and
 * below it. Nested layouts wrap from the outside in. A layout that only uses `children` still fits.
 */
export function defineLayout(component: ComponentType<LayoutProps>, options?: LayoutOptions): Layout {
  if (typeof component !== 'function') throw new TypeError('defineLayout: pass a Preact component');
  if (options !== undefined && (typeof options !== 'object' || options === null)) {
    throw new TypeError('defineLayout: options must be an object');
  }
  const layout = ((props: LayoutProps) => h(component, props)) as Layout;
  Object.defineProperty(layout, LAYOUT, { value: true });
  const head = options?.head;
  if (head !== undefined) {
    if (typeof head !== 'function') validatePageHead(head, 'defineLayout', 'page');
    Object.defineProperty(layout, LAYOUT_HEAD, { value: head });
  }
  return layout;
}

/** Resolve the head a layout contributes to a page, validating a head function on every render. */
export function layoutHead(layout: Layout, page: LayoutPage): PageHead | undefined {
  const head = layout[LAYOUT_HEAD];
  if (head === undefined) return undefined;
  if (typeof head !== 'function') return head;
  const value = head(page);
  validatePageHead(value, `layout for ${page.path}`, 'page');
  return value;
}

/** True for a value `defineLayout` returned. */
export function isLayout(value: unknown): value is Layout {
  return typeof value === 'function' && (value as Layout)[LAYOUT] === true;
}
