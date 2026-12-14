import { compileResponseShaper, schemaDataClasses } from '@tupik/core';
import type { ClassPaths, SchemaConverter } from '@tupik/core';
import type { ComponentType } from 'preact';
import { actionCoversPageAccess, assertSameOrigin, echoValues, readForm, validateForm } from './action.js';
import { withLayouts } from './layouts.js';
import type { Layout, LayoutPage, Page, PageContext, FormState } from './page.js';
import { isActionError, layoutHead } from './page.js';
import { overlayHtml } from './overlay.js';
import { mergePageHeads, renderPage, validatePageHead } from './render.js';
import { canonicalPath } from './prerender.js';
import type { DocumentParts, GlobalHead, PageAssets, PageHead } from './render.js';
import { localeOfPath } from './i18n.js';
import type { ResolvedI18n } from './i18n.js';

/** Settings shared by every page of one `createPages`. */
export interface ServeSettings {
  readonly dev: boolean;
  readonly overlay: boolean;
  readonly lang: string;
  readonly title: string;
  readonly assets: PageAssets;
  readonly document: (parts: DocumentParts) => string;
  readonly head: string;
  readonly globalHead?: GlobalHead;
  readonly trailingSlash?: 'always' | 'never';
  readonly formLimit: number;
  readonly origins: readonly string[];
  readonly schemaConverter: SchemaConverter | undefined;
  /** Set with `createPages({ i18n })`. */
  readonly i18n?: ResolvedI18n;
}

/** The locale one route serves, fixed when the route is registered. */
export interface PageLocale {
  readonly code: string;
  /** `hreflang` links to the same page in every locale; only for a route without parameters. */
  readonly alternates?: NonNullable<PageHead['alternates']>;
}

/** Handlers of one page file: the GET that renders it and, with an `action`, the POST that takes its form. */
export interface PageHandlers {
  readonly render: (ctx: PageContext, status?: number, form?: FormState) => Promise<Response>;
  readonly post?: (ctx: PageContext) => Promise<Response>;
}

/** Builds the handlers of one page: loader, cut to `props`, layouts, document, dev overlay, form action. */
export function pageHandlers(
  page: Page,
  file: string,
  layouts: readonly Layout[],
  settings: ServeSettings,
  wildcard?: string,
  pageLocale?: PageLocale,
): PageHandlers {
  const { dev } = settings;
  if ((page.load === undefined) !== (page.props === undefined)) {
    throw new Error(`pages: "${file}" must declare both \`load\` and \`props\`, or neither`);
  }
  const shaper =
    page.props === undefined
      ? undefined
      : compileResponseShaper({ 200: page.props }, { mode: dev ? 'validate' : 'strip', converter: settings.schemaConverter, dev, label: `page ${file}` });
  if (page.props !== undefined && shaper === undefined) {
    throw new Error(
      `pages: "${file}" has a props schema with no field list, so its loader output could not be cut; ` +
        'use a schema that exposes JSON Schema, pass schemaConverter or list the fields with classify(schema, classes, { fields })',
    );
  }
  const classes: ClassPaths = settings.overlay && page.props !== undefined ? schemaDataClasses(page.props) : {};
  const titleOf = (props: unknown): string => {
    const title = page.title;
    if (typeof title === 'function') return (title as (value: unknown) => string)(props);
    return title ?? settings.title;
  };
  const headOf = (props: unknown): PageHead | undefined => {
    const head = page.head;
    if (head === undefined) return undefined;
    if (typeof head !== 'function') return head;
    const value = (head as (value: unknown) => PageHead)(props);
    validatePageHead(value, `pages: "${file}"`, 'page');
    return value;
  };

  /**
   * The parameters as the loader and the action see them, written back to the context. With i18n they carry `locale`:
   * the one of the route, or for an error page the one the address starts with (the default when it has none).
   */
  const prepare = (ctx: PageContext): { readonly params: Record<string, string>; readonly locale: string | undefined } => {
    const normalized = normalizeParams(ctx.params as Record<string, string>, ctx.req.url, wildcard);
    const i18n = settings.i18n;
    const locale = pageLocale?.code ?? (i18n === undefined ? undefined : (localeOfPath(new URL(ctx.req.url).pathname, i18n) ?? i18n.defaultLocale));
    const params = locale === undefined ? normalized : { ...normalized, locale };
    (ctx as { params: Record<string, string> }).params = params;
    return { params, locale };
  };

  const render = async (ctx: PageContext, status = 200, form?: FormState): Promise<Response> => {
    const { params: normalizedParams, locale } = prepare(ctx);
    let props: Record<string, unknown> = {};
    let returned: readonly string[] = [];
    if (page.load !== undefined && shaper !== undefined) {
      const data: unknown = await page.load(ctx);
      if (data instanceof Response) return data;
      returned = typeof data === 'object' && data !== null ? Object.keys(data) : [];
      props = shaper(data, 200) as Record<string, unknown>;
    }
    const kept = Object.keys(props);
    const after =
      settings.overlay
        ? overlayHtml({ file, access: page.access, actionAccess: page.action?.access ?? (page.action ? page.access : undefined), classes, kept, cut: returned.filter((key) => !kept.includes(key)) })
        : '';
    const title = titleOf(props);
    const layoutPage: LayoutPage = {
      title,
      path: canonicalPath(new URL(ctx.req.url).pathname, settings.trailingSlash ?? 'never'),
      params: normalizedParams,
      props,
      ...(locale === undefined ? {} : { locale }),
    };
    const component = withLayouts(page.component as ComponentType<object>, layouts, layoutPage);
    const pageHead = headOf(props);
    const layoutHeads = layouts.map((layout) => layoutHead(layout, layoutPage));
    // The links to the other locales of this page, unless a layout or the page declares its own.
    const declared = [...layoutHeads, pageHead].some((head) => head?.alternates !== undefined);
    const localeHead: PageHead | undefined = pageLocale?.alternates === undefined || declared ? undefined : { alternates: pageLocale.alternates };
    const mergedHead = mergePageHeads(settings.globalHead, localeHead, ...layoutHeads, pageHead);
    const componentProps = { ...(locale === undefined ? {} : { locale }), ...props, ...(form === undefined ? {} : { form }) };
    const html = renderPage(component as never, componentProps, {
      title,
      lang: locale ?? settings.lang,
      assets: settings.assets,
      document: settings.document,
      ...(mergedHead === undefined ? {} : { pageHead: mergedHead }),
      head: settings.head,
      after,
    });
    return ctx.status(status).html(html);
  };

  const action = page.action;
  if (action === undefined) return { render };
  // A looser action access must not show the page (and its loader data) to a caller the page itself would refuse.
  const rejected: (ctx: PageContext, status: number, form: FormState) => Promise<Response> = actionCoversPageAccess(page.access, action.access)
    ? render
    : (_ctx, status, form) => Promise.resolve(Response.json({ code: 'INVALID_FORM', errors: form.errors }, { status }));
  const post = async (ctx: PageContext): Promise<Response> => {
    prepare(ctx);
    const request = ctx.req as Request;
    assertSameOrigin(request, settings.origins);
    const fields = await readForm(request, settings.formLimit);
    const values = (): Record<string, string> => echoValues(action.input, fields);
    const checked = await validateForm(action.input, fields);
    if ('errors' in checked) return rejected(ctx, 422, { errors: checked.errors, values: values() });
    const result = await action.handle(ctx, checked.value as never);
    if (result instanceof Response) return result;
    if (isActionError(result)) return rejected(ctx, result.status, { errors: result.errors, values: values() });
    // Post, redirect, get: a reload does not post the form again.
    const url = new URL(request.url);
    return ctx.redirect(url.pathname.replace(/^\/+/, '/') + url.search, 303);
  };
  return { render, post };
}

/** Strips a single trailing slash from the wildcard parameter of a canonical URL that ends with `/`. */
function normalizeParams(params: Record<string, string>, requestUrl: string, wildcard?: string): Record<string, string> {
  const pathname = new URL(requestUrl).pathname;
  if (wildcard === undefined || !pathname.endsWith('/') || pathname === '/') return params;
  const value = params[wildcard];
  if (value === undefined || !value.endsWith('/')) return params;
  return { ...params, [wildcard]: value.slice(0, -1) };
}

/** Thrown by `notFound()`: the pages module answers 404 with `_404` when there is one. */
export class PageNotFound extends Error {
  constructor() {
    super('Page not found');
    this.name = 'PageNotFound';
  }
}

/** Ends a loader or an action with a 404, rendered by `pages/_404` for a browser. */
export function notFound(): never {
  throw new PageNotFound();
}
