import type { Access, StandardSchemaV1, TupikContext } from '@tupik/core';
import type { ComponentType } from 'preact';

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

interface PageBase {
  /** Who may open the page. Checked before the loader runs, like any Tupik route. */
  readonly access: Access<Record<string, unknown>, never, unknown>;
  /** Document title, plain or from the props. */
  readonly title?: string | ((props: never) => string);
}

/** A page with data: the loader output passes through `props`, which keeps only declared fields and drops `secret` ones. */
export interface DataPage<TSchema extends StandardSchemaV1> extends PageBase {
  readonly props: TSchema;
  readonly load: (ctx: PageContext) => LoaderResult<InputOf<TSchema>> | Promise<LoaderResult<InputOf<TSchema>>>;
  readonly component: ComponentType<PageProps<TSchema>>;
  readonly title?: string | ((props: PageProps<TSchema>) => string);
}

/** A page without data: nothing to cut, so no props schema. */
export interface StaticPage extends PageBase {
  readonly props?: undefined;
  readonly load?: undefined;
  readonly component: ComponentType<Record<string, never>>;
  readonly title?: string;
}

export type PageDefinition = DataPage<StandardSchemaV1> | StaticPage;

const PAGE = Symbol.for('tupik.page');

/** Marked page definition, as `definePage` returns it. */
export type Page<T extends PageDefinition = PageDefinition> = T & { readonly [PAGE]: true };

/**
 * Declares a page. `access` is required; a page that loads data must declare `props`, the schema its loader output
 * is cut to before the component (and any island) sees it.
 */
export function definePage<TSchema extends StandardSchemaV1>(page: DataPage<TSchema>): Page<DataPage<TSchema>>;
export function definePage(page: StaticPage): Page<StaticPage>;
export function definePage(page: PageDefinition): Page {
  if (page === null || typeof page !== 'object') throw new TypeError('definePage: pass the page definition object');
  if (page.access === undefined) throw new TypeError('definePage: `access` is required (use "public" for an open page)');
  if (typeof page.component !== 'function') throw new TypeError('definePage: `component` must be a Preact component');
  if (page.load !== undefined && page.props === undefined) {
    throw new TypeError('definePage: a page with `load` must declare `props`, the schema the loader output is cut to');
  }
  return Object.freeze({ ...page, [PAGE]: true as const });
}

/** True for a value `definePage` returned. */
export function isPage(value: unknown): value is Page {
  return typeof value === 'object' && value !== null && (value as Record<symbol, unknown>)[PAGE] === true;
}
