import { createModule } from '@tupik/core';
import type { Handler, ModuleBuilder, RouteSchema, SchemaConverter } from '@tupik/core';
import { DEFAULT_FORM_LIMIT } from './action.js';
import { registerAffixGroup } from './dispatch.js';
import type { RouteEntry } from './dispatch.js';
import { layoutsFor, specialFiles } from './layouts.js';
import { isPage } from './page.js';
import type { Page, PageContext } from './page.js';
import { canonicalPath } from './prerender.js';
import type { HtmlFiles, PrerenderTarget, StaticPaths } from './prerender.js';
import { registerAuditRoutes, registerBuildFiles, registerHtmlFiles, registerNotFoundPage, registerPrerender, registerStaticPaths } from './prerender-registry.js';
import { localePath, localePrefix, resolveI18n } from './i18n.js';
import type { I18nOptions, ResolvedI18n } from './i18n.js';
import { headersFile, isHtmlResponse, validateHeaders, withDefaultHeaders } from './headers.js';
import type { Header } from './headers.js';
import { redirectResponse, redirectsFile, validateRedirects } from './redirects.js';
import { defaultDocument, mergePageHeads, navigationHead, validatePageHead } from './render.js';
import type { DocumentParts, GlobalHead, PageAssets } from './render.js';
import { robotsFile } from './robots.js';
import { validateInlineStyles } from './inline-styles.js';
import type { RobotsOptions } from './robots.js';
import {
  SPECULATION_RULES_HEADER,
  SPECULATION_RULES_PATH,
  SPECULATION_RULES_TYPE,
  speculationRules,
  speculationRulesFile,
  validatePrefetch,
} from './prefetch.js';
import type { Prefetch, PrefetchRules } from './prefetch.js';
import { isPureRoute, pageRoutes, relativeTo } from './routes.js';
import type { PageRoute } from './routes.js';
import { PageNotFound, auditRoute, pageHandlers } from './serve.js';
import type { PageHandlers, PageLocale, ServeSettings } from './serve.js';
import { sitemapFile, validateSitemapCallbacks, validateSitemapOrigin } from './sitemap.js';

export { notFound } from './serve.js';
export { localePath } from './i18n.js';
export type { I18nOptions } from './i18n.js';
export { actionError, defineLayout, definePage, isActionError, isLayout, isPage } from './page.js';
export type {
  ActionError,
  ActionInputs,
  DataPage,
  FormState,
  Layout,
  LayoutOptions,
  LayoutPage,
  LayoutProps,
  LoaderResult,
  Page,
  PageAction,
  PageActions,
  PageCache,
  PageContext,
  PageDefinition,
  PageExtras,
  PageProps,
  Prerender,
  PrerenderKey,
  StaticPage,
} from './page.js';
export { island, serializeProps, ISLAND_TAG } from './island.js';
export type { Hydrate, Island, IslandOptions } from './island.js';
export { enhanceForms, fieldProps } from './form.js';
export type { EnhanceFormsOptions, FieldProps } from './form.js';
export { errorEndpoint, reportErrors } from './error-report.js';
export type { ReportErrorsOptions } from './error-report.js';
export { defaultDocument, escapeHtml, mergePageHeads, navigationHead, renderPage } from './render.js';
export { INLINE_STYLE_CSS, INLINE_STYLE_HASHES } from './inline-styles.js';
export type { DocumentParts, GlobalHead, InlineScript, MetaTag, PageAssets, PageHead, RenderOptions, ScriptFile } from './render.js';
// `RenderOptions.onIslands` hands these over.
export type { IslandUse } from './audit.js';
export type { Prefetch, PrefetchRules } from './prefetch.js';
export type { Header } from './headers.js';
export { fileToPattern, pageRoutes } from './routes.js';
export { href } from './href.js';
export type { HrefPattern, PatternParams, RegisteredRoutes } from './href.js';
export { routeTypes } from './route-types.js';
export type { PageRoute } from './routes.js';
export { canonicalPath, checkLinks, fileOf, fillPattern, islandPreloads, prerenderPaths, renderNotFound, renderStatic, renderStaticEach, withModulePreloads } from './prerender.js';
export { consentGate, consentScript, readConsent, writeConsent } from './consent.js';
export type { ConsentChoice, ConsentScriptOptions } from './consent.js';
export { AI_CRAWLERS, robotsFile } from './robots.js';
export type { RobotsOptions, RobotsRule } from './robots.js';
export { auditSeo } from './seo-audit.js';
export type { SeoAuditOptions, SeoFinding, SeoRule, SeoSeverity } from './seo-audit.js';
export { jsonLdGraph } from './json-ld.js';
export type { JsonLdNode } from './json-ld.js';
export { collectPrerenderPaths } from './prerender-registry.js';
export type { BuildFilePage, CheckLinksOptions, ClientManifest, ClientManifestChunk, HtmlFiles, PrerenderTarget, RenderStaticEachOptions, RenderStaticLimit, StaticFile, StaticPaths } from './prerender.js';

export interface PagesOptions {
  /** Page modules, usually `import.meta.glob('./pages/**\/*.tsx', { eager: true })`. */
  readonly pages: Readonly<Record<string, unknown>>;
  /** Folder the glob keys are relative to (default `/pages/`). */
  readonly root?: string;
  /** Scripts and styles to link, usually `virtual:tupik-pages/assets` from the Vite plugin. */
  readonly assets?: PageAssets;
  /** `<html lang>` (default `en`). */
  readonly lang?: string;
  /** Canonical trailing slash policy for page URLs (default `never`). */
  readonly trailingSlash?: 'always' | 'never';
  /**
   * Output file of each prerendered page: `directory` writes `about/index.html` (default), `file` writes `about.html`
   * and serves it at `/about` on hosts without `html_handling` (Cloudflare Pages). `file` needs `trailingSlash: 'never'`.
   */
  readonly htmlFiles?: HtmlFiles;
  /** Global `<html>` attributes merged into every page (page wins). */
  readonly htmlAttrs?: Readonly<Record<string, string>>;
  /** Global head applied to every page (page scalars win; arrays sum global first). Only this head takes inline `scripts`. */
  readonly head?: GlobalHead;
  /** Default title for pages that declare none. */
  readonly title?: string;
  /** Custom HTML shell. */
  readonly document?: (parts: DocumentParts) => string;
  /** Dev mode: loader output is validated against `props` and a returned secret field throws instead of being cut. */
  readonly dev?: boolean;
  /** A panel on every page with its access rule, its props and what the cut removed. Defaults to `dev`; never turn it on in production. */
  readonly overlay?: boolean;
  /** Cross-document view transitions between pages, with no JavaScript (default false). */
  readonly viewTransitions?: boolean;
  /** Prefetch same-origin links with speculation rules: `hover` or `eager` (default false). */
  readonly prefetch?: Prefetch;
  /**
   * How the prefetch rules are delivered (default `inline`). `header` serves `/speculation-rules.json` and sends a
   * `Speculation-Rules` header on HTML, for a CSP without `'inline-speculation-rules'`. Needs `prefetch`.
   */
  readonly prefetchRules?: PrefetchRules;
  /**
   * Security headers (`Content-Security-Policy`, `X-Content-Type-Options`, ...) on every response the app renders, and in
   * `_headers` for the static files. A header a page or action sets itself is kept.
   */
  readonly headers?: Readonly<Record<string, string>>;
  /** Largest form body a page action reads, in bytes (default 1 MiB). */
  readonly formLimit?: number;
  /** Public origins the app answers on, when a proxy changes the host or scheme the server sees (form posts check `Origin`). */
  readonly origins?: readonly string[];
  /** Standard Schema → JSON Schema, when the props schema does not expose one (same option as `createApp`). */
  readonly schemaConverter?: SchemaConverter;
  /** Extra paths served by ordinary app routes and written by the static build (`/llms.txt`, `/og/home.png`). */
  readonly staticPaths?: StaticPaths;
  /** Permanent redirects: each origin is a GET/HEAD route that answers 308, and the static build writes `_redirects`. */
  readonly redirects?: Readonly<Record<string, string>>;
  /** Write `sitemap.xml` with every prerendered page. */
  readonly sitemap?: PagesSitemapOptions;
  /**
   * Write `robots.txt` in the static build. `{}` allows every crawler. The `Sitemap` line uses `robots.origin`, or
   * `sitemap.origin` when it is left out. It replaces a `robots.txt` copied from `public/`. Default: no file.
   */
  readonly robots?: PagesRobotsOptions;
  /**
   * Serve every page once per locale: the default locale at its own path (`/about`) and the others under their code
   * (`/pt/about`). The locale reaches loaders and actions as `ctx.params.locale`, page components as the `locale`
   * prop and layouts as `page.locale`; it is the document language, and a page without parameters links its other
   * locales with `hreflang`. Without this option nothing changes. See `I18nOptions` and `localePath`.
   */
  readonly i18n?: I18nOptions;
}

/** Sitemap generation for the static build. */
export interface PagesSitemapOptions {
  /** Absolute site origin, such as `https://tupik.org` (no trailing slash, path, query or fragment). */
  readonly origin: string;
  /**
   * Last change of a page, written as `<lastmod>`: return a W3C date (`2026-01-31` or `2026-01-31T12:00:00Z`) for
   * the path, or `undefined` to leave the tag out. Anything else throws in the build, naming the path. Default: no
   * `<lastmod>` at all.
   */
  readonly lastmod?: (path: string) => string | undefined;
  /** Return true to leave a prerendered path out of the sitemap. Default: every page is listed, except `404.html`. */
  readonly exclude?: (path: string) => boolean;
}

/** `robots.txt` generation for the static build: the options of `robotsFile` and the origin of its `Sitemap` line. */
export interface PagesRobotsOptions extends RobotsOptions {
  /** Absolute https origin of the site, under the same rules as `sitemap.origin`, which is the default. */
  readonly origin?: string;
}

/** The pages module, with the handler that renders `_404` for unmatched browser requests. */
export type PagesModule = ModuleBuilder & {
  /** Pass to `app.notFound(...)`: renders `pages/_404` for an HTML request, a JSON 404 otherwise. */
  readonly notFound: Handler<Record<string, unknown>, RouteSchema>;
};

/**
 * Turns page files into a Tupik module. Each page is a GET route that runs its `access` rule, then the loader, whose
 * output is cut to the `props` schema (undeclared fields dropped, `secret` fields never rendered) before the
 * component sees it. A page with an `action` (or named `actions`) also takes a form POST. `_layout` files wrap the pages of their folder;
 * `_404` and `_500` render errors. Register it on your app: `app.register(pages).notFound(pages.notFound)`.
 */
export function createPages(options: PagesOptions): PagesModule {
  const root = options.root ?? '/pages/';
  const trailingSlash = options.trailingSlash ?? 'never';
  const htmlFiles = options.htmlFiles ?? 'directory';
  // A file layout serves /about from about.html; the canonical /about/ of 'always' would need about/index.html.
  if (htmlFiles === 'file' && trailingSlash === 'always') {
    throw new Error(`pages: htmlFiles "file" writes about.html, which serves /about, so it needs trailingSlash "never" (not "always")`);
  }
  registerHtmlFiles(htmlFiles);
  const globalHtmlAttrs = { ...(options.head?.htmlAttrs ?? {}), ...(options.htmlAttrs ?? {}) };
  const globalHead: GlobalHead | undefined =
    options.head !== undefined || Object.keys(globalHtmlAttrs).length > 0
      ? {
          ...(options.head ?? {}),
          ...(Object.keys(globalHtmlAttrs).length > 0 ? { htmlAttrs: globalHtmlAttrs } : {}),
        }
      : undefined;
  // One check covers the head and both sources of <html> attributes: validatePageHead checks htmlAttrs too.
  if (globalHead !== undefined) validatePageHead(globalHead, 'createPages', 'global');
  // Validated here so the alternates can use it; the sitemap block below reuses the result.
  const sitemapOrigin = options.sitemap === undefined ? undefined : validateSitemapOrigin(options.sitemap.origin);
  const i18n: ResolvedI18n | undefined = options.i18n === undefined ? undefined : resolveI18n(options.i18n, sitemapOrigin);
  const settings: ServeSettings = {
    dev: options.dev ?? false,
    overlay: options.overlay ?? options.dev ?? false,
    lang: options.lang ?? 'en',
    title: options.title ?? '',
    assets: options.assets ?? {},
    document: options.document ?? defaultDocument,
    head: navigationHead(options),
    formLimit: options.formLimit ?? DEFAULT_FORM_LIMIT,
    origins: options.origins ?? [],
    schemaConverter: options.schemaConverter,
    trailingSlash,
    ...(globalHead === undefined ? {} : { globalHead }),
    ...(i18n === undefined ? {} : { i18n }),
  };
  const siteHeaders = validateHeaders(options.headers ?? {});
  validatePrefetch(options.prefetch, options.prefetchRules, siteHeaders);
  validateInlineStyles(options, siteHeaders);
  // `header` mode: the rules file and the HTML header. Undefined in every other case.
  const headerPrefetch =
    options.prefetchRules === 'header' && options.prefetch !== undefined && options.prefetch !== false ? options.prefetch : undefined;
  // HTML documents also announce the rules; every other response gets only the site headers.
  const documentHeaders: readonly Header[] = headerPrefetch !== undefined ? [...siteHeaders, SPECULATION_RULES_HEADER] : siteHeaders;
  const withHeaders = (response: Response): Response =>
    withDefaultHeaders(response, isHtmlResponse(response) ? documentHeaders : siteHeaders);
  const special = specialFiles(options.pages, root);
  const errorPage = (page: Page | undefined, file: string): PageHandlers | undefined =>
    page === undefined ? undefined : pageHandlers(page, file, layoutsFor(file, special.layouts), settings);
  const notFoundPage = errorPage(special.notFound, '_404.tsx');
  const serverErrorPage = errorPage(special.error, '_500.tsx');
  if (notFoundPage !== undefined) registerNotFoundPage();
  if (options.staticPaths !== undefined) registerStaticPaths(options.staticPaths);
  const module = createModule();
  const prerender: PrerenderTarget[] = [];
  const fileRoutes = pageRoutes(Object.keys(options.pages), root);
  // With i18n each file is one route per locale, the default locale first; the locale of a route is fixed here.
  const localeOf = new Map<PageRoute, PageLocale>();
  const routes = i18n === undefined ? fileRoutes : localizedRoutes(fileRoutes, i18n, trailingSlash, localeOf);
  // One hook covers every response of the module: pages, actions, redirects and the error pages.
  module.onSend((_ctx, response) => withHeaders(response));
  if (documentHeaders.length > 0) registerBuildFiles(() => [headersFile(documentHeaders)]);
  if (headerPrefetch !== undefined) {
    if (routes.some((route) => route.pattern === SPECULATION_RULES_PATH)) {
      throw new Error(`pages: ${SPECULATION_RULES_PATH} is the speculation rules file; a page cannot use that path`);
    }
    const rules = (): Response => new Response(speculationRules(headerPrefetch), { headers: { 'content-type': SPECULATION_RULES_TYPE } });
    module.get(SPECULATION_RULES_PATH, { access: 'public', handler: rules } as never);
    registerBuildFiles(() => [speculationRulesFile(headerPrefetch)]);
  }

  // With every locale prefixed nothing is served at `/`: it goes to the default locale, unless a redirect says otherwise.
  const rootRedirect: Readonly<Record<string, string>> =
    i18n !== undefined && i18n.prefixDefault ? { '/': canonicalPath(`/${i18n.defaultLocale}`, trailingSlash) } : {};
  const redirects = options.redirects === undefined && i18n?.prefixDefault !== true ? undefined : { ...rootRedirect, ...(options.redirects ?? {}) };
  if (redirects !== undefined) {
    const entries = validateRedirects(redirects);
    for (const { from } of entries) {
      const page = routes.find((route) => route.pattern === from);
      if (page !== undefined) throw new Error(`pages: redirect "${from}" has the same path as the page ${page.file}`);
    }
    for (const { from, to } of entries) {
      const redirect = (): Response => redirectResponse(to);
      module.get(from, { access: 'public', handler: redirect } as never);
      module.head(from, { access: 'public', handler: redirect } as never);
    }
    if (entries.length > 0) registerBuildFiles(() => [redirectsFile(entries)]);
  }
  if (options.sitemap !== undefined && sitemapOrigin !== undefined) {
    const origin = sitemapOrigin;
    validateSitemapCallbacks(options.sitemap);
    const { lastmod, exclude } = options.sitemap;
    registerBuildFiles((pages) => [sitemapFile(origin, pages, { lastmod, exclude })]);
  }
  if (options.robots !== undefined) {
    const { origin, ...robots } = options.robots;
    // Built now, so an invalid rule stops the app at startup and not at the end of a build.
    const file = robotsFile(origin ?? sitemapOrigin, robots);
    registerBuildFiles(() => [file]);
  }

  const entryOf = (route: PageRoute): RouteEntry => {
    const file = route.file;
    const page = pageOf(options.pages[file], file);
    const wildcard = route.pattern.includes('*');
    const wildcardParam = wildcard ? route.pattern.slice(route.pattern.indexOf('*') + 1) : undefined;
    const handlers = pageHandlers(
      page,
      file,
      layoutsFor(relativeTo(file, root) ?? file, special.layouts),
      settings,
      wildcardParam,
      localeOf.get(route),
      route.urlPattern,
    );
    return { route, page, handlers };
  };
  const registerPage = ({ route, page, handlers }: RouteEntry): void => {
    const { pattern } = route;
    const wildcard = pattern.includes('*');
    const canonicalPattern = wildcard ? pattern : canonicalPath(pattern, trailingSlash);
    const otherPattern = wildcard
      ? null
      : trailingSlash === 'always'
        ? (pattern === '/' ? null : pattern)
        : (pattern === '/' ? null : pattern + '/');
    // Both slash variants of a wildcard route match it, so send the non-canonical one to the canonical URL.
    const render = (ctx: PageContext): Response | Promise<Response> => canonicalRedirect(ctx, trailingSlash) ?? handlers.render(ctx);
    module.get(canonicalPattern, { access: page.access, handler: render } as never);
    if (otherPattern !== null && otherPattern !== canonicalPattern) {
      const location = canonicalLocation(otherPattern, trailingSlash);
      if (location !== undefined) {
        // 308 keeps the method and body: a form posted to the other variant reaches the canonical URL.
        // A file path with a trailing slash is left alone (see canonicalPath): it is not a page address.
        const redirect = (ctx: PageContext): Response => {
          const response = canonicalRedirect(ctx, trailingSlash);
          if (response === undefined) throw new PageNotFound();
          return response;
        };
        module.get(otherPattern, { access: 'public', handler: redirect } as never);
        module.head(otherPattern, { access: 'public', handler: redirect } as never);
        if (handlers.post !== undefined) module.post(otherPattern, { access: 'public', handler: redirect } as never);
      }
    }
    if (handlers.post !== undefined) {
      const post = (ctx: PageContext): Response | Promise<Response> => canonicalRedirect(ctx, trailingSlash) ?? handlers.post!(ctx);
      module.post(canonicalPattern, { access: handlers.postAccess ?? page.access, handler: post } as never);
    }
  };
  const groups = new Map<string, RouteEntry[]>();
  for (const route of routes) {
    const entry = entryOf(route);
    const group = groups.get(route.pattern);
    if (group === undefined) groups.set(route.pattern, [entry]);
    else group.push(entry);
  }
  for (const group of groups.values()) {
    const first = group[0];
    if (first === undefined) continue;
    if (group.length === 1 && isPureRoute(first.route)) registerPage(first);
    else registerAffixGroup({ module, entries: group, trailingSlash, canonicalRedirect: (ctx) => canonicalRedirect(ctx, trailingSlash) });
    for (const { route, page } of group) {
      if (page.prerender !== undefined && page.prerender !== false) {
        const locale = localeOf.get(route)?.code;
        prerender.push({
          pattern: route.pattern,
          urlPattern: route.urlPattern,
          prerender: page.prerender,
          ...(locale === undefined ? {} : { locale }),
          ...(page.prerenderKey === undefined ? {} : { key: page.prerenderKey }),
        });
      }
    }
  }
  registerPrerender(prerender, trailingSlash);
  registerAuditRoutes(() =>
    [...groups.values()].flat().map(({ route, page }) => auditRoute(page, route.file, route.urlPattern, localeOf.get(route)?.code)),
  );

  module.onError(async (error, ctx) => {
    const html = wantsHtml(ctx.req);
    if (error instanceof PageNotFound) {
      if (notFoundPage !== undefined && html) return notFoundPage.render(ctx as unknown as PageContext, 404);
      return Response.json({ code: 'NOT_FOUND', message: 'Not found' }, { status: 404 });
    }
    // A module hook turns off the engine's own log, so log here as it would.
    // Name and message only: the error object can carry request data or secrets. The stack is kept in dev.
    console.error('[tupik] %s %s failed: %s', ctx.req.method, new URL(ctx.req.url).pathname, describeError(error, settings.dev));
    if (serverErrorPage === undefined || !html) return undefined;
    return serverErrorPage.render(ctx as unknown as PageContext, 500);
  });

  // The app calls this outside the module pipeline, so its response gets the headers here.
  const notFound = async (ctx: PageContext): Promise<Response> =>
    withHeaders(
      notFoundPage !== undefined && wantsHtml(ctx.req)
        ? await notFoundPage.render(ctx, 404)
        : Response.json({ code: 'NOT_FOUND', message: 'Route not found' }, { status: 404 }),
    );
  return Object.assign(module as unknown as ModuleBuilder, { notFound: notFound as never });
}

/**
 * One route per file and locale, the default locale first, each with its URL prefix. Records the locale of every
 * route in `localeOf`, with the `hreflang` links of a route without parameters. Refuses a file whose path already
 * starts with a locale, or that has its own `locale` parameter: both would fight the prefix.
 */
function localizedRoutes(
  routes: readonly PageRoute[],
  i18n: ResolvedI18n,
  trailingSlash: 'always' | 'never',
  localeOf: Map<PageRoute, PageLocale>,
): PageRoute[] {
  for (const route of routes) {
    if (/[:*]locale(?![\w$])/.test(route.pattern)) throw new Error(`pages: "${route.file}" has a parameter named "locale", which i18n sets itself`);
    const first = route.pattern.split('/')[1] ?? '';
    const clash = i18n.locales.find((locale) => locale.toLowerCase() === first.toLowerCase());
    if (clash !== undefined) {
      throw new Error(
        `pages: "${route.file}" starts with the locale "${clash}"; with i18n every page is served under each locale, so keep the file outside a locale folder`,
      );
    }
  }
  const ordered = [i18n.defaultLocale, ...i18n.locales.filter((locale) => locale !== i18n.defaultLocale)];
  const prefixed = (pattern: string, locale: string): string => {
    const prefix = localePrefix(locale, i18n);
    return pattern === '/' ? prefix || '/' : prefix + pattern;
  };
  const out: PageRoute[] = [];
  for (const code of ordered) {
    for (const route of routes) {
      const localized: PageRoute = { ...route, pattern: prefixed(route.pattern, code), urlPattern: prefixed(route.urlPattern, code) };
      const href = (locale: string): string => i18n.origin + canonicalPath(localePath(route.urlPattern, locale, i18n), trailingSlash);
      const alternates = /[:*]/.test(route.urlPattern)
        ? undefined
        : [...i18n.locales.map((locale) => ({ hreflang: locale, href: href(locale) })), { hreflang: 'x-default', href: href(i18n.defaultLocale) }];
      localeOf.set(localized, alternates === undefined ? { code } : { code, alternates });
      out.push(localized);
    }
  }
  return out;
}

/** `Name: message` of a thrown value, with the stack when `withStack`; never its other properties. */
function describeError(error: unknown, withStack: boolean): string {
  if (!(error instanceof Error)) return typeof error;
  if (withStack && error.stack !== undefined) return error.stack;
  return `${error.name}: ${error.message}`;
}

/** A browser navigation asks for HTML; API clients and fetch calls do not. */
function wantsHtml(request: { readonly method: string; readonly headers: Headers }): boolean {
  return (request.method === 'GET' || request.method === 'HEAD' || request.method === 'POST') && (request.headers.get('accept') ?? '').includes('text/html');
}

/**
 * Canonical trailing-slash form of a path, or undefined when the path must stay as it is. A path that starts with `//`
 * (a catch-all at the root matches `//evil.example/`) is never redirected: as a `location` it would leave the site.
 */
function canonicalLocation(pathname: string, trailingSlash: 'always' | 'never'): string | undefined {
  if (pathname.startsWith('//')) return undefined;
  const canonical = canonicalPath(pathname, trailingSlash);
  return canonical === pathname ? undefined : canonical;
}

/** 308 to the canonical trailing-slash form of the request URL, keeping the query; undefined when it already is canonical. */
function canonicalRedirect(ctx: PageContext, trailingSlash: 'always' | 'never'): Response | undefined {
  const url = new URL(ctx.req.url);
  const location = canonicalLocation(url.pathname, trailingSlash);
  return location === undefined ? undefined : new Response(null, { status: 308, headers: { location: location + url.search } });
}

function pageOf(value: unknown, file: string): Page {
  const candidate = typeof value === 'object' && value !== null && 'default' in value ? (value as { default: unknown }).default : value;
  if (!isPage(candidate)) throw new Error(`pages: "${file}" must export default definePage({ ... })`);
  return candidate;
}
