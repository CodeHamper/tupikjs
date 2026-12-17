import { HttpError, compileResponseShaper, schemaDataClasses } from '@tupik/core';
import type { Access, ClassPaths, SchemaConverter } from '@tupik/core';
import type { ComponentType } from 'preact';
import { classifiedIslandProps, describeClassified } from './audit.js';
import type { AuditForm, AuditRoute, IslandUse } from './audit.js';
import { actionCoversPageAccess, assertSameOrigin, echoValues, readForm, validateForm } from './action.js';
import { withLayouts } from './layouts.js';
import type { Layout, LayoutPage, Page, PageAction, PageContext, FormState } from './page.js';
import { isActionError, layoutHead } from './page.js';
import { describeAccess, overlayHtml } from './overlay.js';
import { auditMode, recordAuditRender } from './prerender-registry.js';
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
  /** The one `access` rule of the POST route, shared by `action` and every named action. Set together with `post`. */
  readonly postAccess?: PageAccess;
}

type PageAccess = Access<Record<string, unknown>, never, unknown>;

/** Builds the handlers of one page: loader, cut to `props`, layouts, document, dev overlay, form action. */
export function pageHandlers(
  page: Page,
  file: string,
  layouts: readonly Layout[],
  settings: ServeSettings,
  wildcard?: string,
  pageLocale?: PageLocale,
  /** The URL pattern of the route, for the audit; an error page has none. */
  pattern?: string,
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
  // The audit reads the classes on its first render, so a server that is never audited does not walk the schema.
  let auditClasses: ClassPaths | undefined;
  /** Checks what the islands of one render received; see `tupikPages({ audit })`. */
  const auditIslands = (path: string, props: unknown, uses: readonly IslandUse[]): void => {
    const mode = auditMode();
    if (mode === 'off') return;
    auditClasses ??= page.props === undefined ? {} : schemaDataClasses(page.props);
    const render = { file, pattern, path, islands: classifiedIslandProps(props, auditClasses, uses) };
    if (mode === 'record') return recordAuditRender(render);
    const found = describeClassified(render);
    if (found.length > 0) {
      throw new Error(`pages: island props are public JSON in the HTML, and a classified field reaches one:\n  ${found.join('\n  ')}`);
    }
  };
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
  const postAccess = sharedActionAccess(page, file);
  const cacheControl = publicCacheControl(page, dev);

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
        ? overlayHtml({ file, access: page.access, actionAccess: postAccess, classes, kept, cut: returned.filter((key) => !kept.includes(key)) })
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
      onIslands: (uses) => auditIslands(layoutPage.path, props, uses),
    });
    // Only the page itself, as a GET rendered it: not an error page, not the form state of a rejected post.
    if (cacheControl !== undefined && status === 200 && form === undefined && cacheable(ctx)) ctx.header('cache-control', cacheControl);
    return ctx.status(status).html(html);
  };

  const action = page.action;
  const named = page.actions;
  if (postAccess === undefined) return { render };
  // A looser action access must not show the page (and its loader data) to a caller the page itself would refuse.
  const rejected: (ctx: PageContext, status: number, form: FormState) => Promise<Response> = actionCoversPageAccess(page.access, postAccess)
    ? render
    : (_ctx, status, form) => Promise.resolve(Response.json({ code: 'INVALID_FORM', errors: form.errors }, { status }));
  const post = async (ctx: PageContext): Promise<Response> => {
    prepare(ctx);
    const request = ctx.req as Request;
    assertSameOrigin(request, settings.origins);
    const url = new URL(request.url);
    // Without `actions` the query is not read at all: the single action takes every post, as it always did.
    const name = named === undefined ? undefined : requestedAction(url);
    const selected = name === undefined ? action : named !== undefined && Object.hasOwn(named, name) ? named[name] : undefined;
    if (selected === undefined) {
      await request.body?.cancel();
      throw unknownAction(name);
    }
    const fields = await readForm(request, settings.formLimit);
    const state = (errors: FormState['errors']): FormState => ({
      ...(name === undefined ? {} : { action: name }),
      errors,
      values: echoValues(selected.input, fields),
    });
    const checked = await validateForm(selected.input, fields);
    if ('errors' in checked) return rejected(ctx, 422, state(checked.errors));
    const result = await selected.handle(ctx, checked.value as never);
    if (result instanceof Response) return result;
    if (isActionError(result)) return rejected(ctx, result.status, state(result.errors));
    // Post, redirect, get: a reload does not post the form again. The page URL of a named action has no `action`.
    const search = name === undefined ? url.search : withoutActionParam(url.search);
    return ctx.redirect(url.pathname.replace(/^\/+/, '/') + search, 303);
  };
  return { render, post, postAccess };
}

/**
 * The `Cache-Control` of a page with `cache`, or undefined when it sends none. `'public'` is the one access rule that
 * lets every caller in without looking at who they are, so it is the only one whose HTML a shared cache may keep; any
 * other rule (authenticated, optional auth, a custom one) ignores the option. Off in dev, where a cached page would
 * hide an edit.
 */
function publicCacheControl(page: Page, dev: boolean): string | undefined {
  const cache = page.cache;
  if (cache === undefined || page.access !== 'public' || dev) return undefined;
  const swr = cache.staleWhileRevalidate;
  return `public, max-age=${cache.maxAge}` + (swr === undefined ? '' : `, stale-while-revalidate=${swr}`);
}

/** False when the loader already chose a `Cache-Control`, or set a cookie: that response is for one visitor. */
function cacheable(ctx: PageContext): boolean {
  const headers = ctx.resHeaders;
  return !headers.has('cache-control') && !headers.has('set-cookie');
}

/**
 * The `access` of the POST route: `action` and the named `actions` are one route, so they must share one rule (each
 * defaults to the page `access`). Undefined for a page that takes no post.
 */
function sharedActionAccess(page: Page, file: string): PageAccess | undefined {
  const declared: (readonly [string, PageAction])[] = [];
  if (page.action !== undefined) declared.push(['the page `action`', page.action]);
  for (const [name, action] of Object.entries(page.actions ?? {})) declared.push([`"${name}"`, action]);
  const first = declared[0];
  if (first === undefined) return undefined;
  const access = first[1].access ?? page.access;
  for (const [label, action] of declared) {
    if ((action.access ?? page.access) !== access) {
      throw new Error(
        `pages: "${file}" has actions with different rules: ${label} must use the same \`access\` as ${first[0]}, ` +
          'because every action of a page is the same POST route (check the caller inside `handle` for a finer rule)',
      );
    }
  }
  return access;
}

/** The value of `?action=`: undefined when absent, and a name no page can declare when it is repeated. */
function requestedAction(url: URL): string | undefined {
  const names = url.searchParams.getAll('action');
  return names.length > 1 ? '' : names[0];
}

function unknownAction(name: string | undefined): HttpError {
  return new HttpError(
    name === undefined ? 'Not Found: this page takes a form post only with ?action=<name>' : 'Not Found: this page has no action with that name',
    { status: 404, code: 'UNKNOWN_ACTION' },
  );
}

/** The query string without its `action` parameter, every other pair kept as it was written. */
function withoutActionParam(search: string): string {
  const kept = search
    .slice(1)
    .split('&')
    .filter((pair) => pair !== '' && new URLSearchParams(pair).keys().next().value !== 'action');
  return kept.length === 0 ? '' : '?' + kept.join('&');
}

/** Strips a single trailing slash from the wildcard parameter of a canonical URL that ends with `/`. */
function normalizeParams(params: Record<string, string>, requestUrl: string, wildcard?: string): Record<string, string> {
  const pathname = new URL(requestUrl).pathname;
  if (wildcard === undefined || !pathname.endsWith('/') || pathname === '/') return params;
  const value = params[wildcard];
  if (value === undefined || !value.endsWith('/')) return params;
  return { ...params, [wildcard]: value.slice(0, -1) };
}

/** What the audit manifest says about a page route: its rule, its classes and the forms it takes. */
export function auditRoute(page: Page, file: string, path: string, locale: string | undefined): AuditRoute {
  const postAccess = sharedActionAccess(page, file);
  const form = (action: string | null, declared: PageAction): AuditForm => ({
    action,
    method: 'POST',
    access: describeAccess(postAccess),
    classes: schemaDataClasses(declared.input),
  });
  const forms = [
    ...(page.action === undefined ? [] : [form(null, page.action)]),
    ...Object.entries(page.actions ?? {}).map(([name, declared]) => form(name, declared)),
  ];
  return {
    path,
    file,
    access: describeAccess(page.access),
    methods: forms.length > 0 ? ['GET', 'POST'] : ['GET'],
    prerender: page.prerender !== undefined && page.prerender !== false,
    classes: page.props === undefined ? {} : schemaDataClasses(page.props),
    forms,
    ...(locale === undefined ? {} : { locale }),
    // As `publicCacheControl` decides: a page that is not public sends no `Cache-Control`, whatever it declares.
    ...(page.cache === undefined || page.access !== 'public'
      ? {}
      : {
          cache: {
            maxAge: page.cache.maxAge,
            ...(page.cache.staleWhileRevalidate === undefined ? {} : { staleWhileRevalidate: page.cache.staleWhileRevalidate }),
          },
        }),
  };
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
