import { compileResponseShaper, schemaDataClasses } from '@tupik/core';
import type { ClassPaths, SchemaConverter } from '@tupik/core';
import type { ComponentType } from 'preact';
import { assertSameOrigin, echoValues, readForm, validateForm } from './action.js';
import { withLayouts } from './layouts.js';
import type { Layout, Page, PageContext, FormState } from './page.js';
import { isActionError } from './page.js';
import { overlayHtml } from './overlay.js';
import { renderPage } from './render.js';
import type { DocumentParts, PageAssets } from './render.js';

/** Settings shared by every page of one `createPages`. */
export interface ServeSettings {
  readonly dev: boolean;
  readonly overlay: boolean;
  readonly lang: string;
  readonly title: string;
  readonly assets: PageAssets;
  readonly document: (parts: DocumentParts) => string;
  readonly head: string;
  readonly formLimit: number;
  readonly origins: readonly string[];
  readonly schemaConverter: SchemaConverter | undefined;
}

/** Handlers of one page file: the GET that renders it and, with an `action`, the POST that takes its form. */
export interface PageHandlers {
  readonly render: (ctx: PageContext, status?: number, form?: FormState) => Promise<Response>;
  readonly post?: (ctx: PageContext) => Promise<Response>;
}

/** Builds the handlers of one page: loader, cut to `props`, layouts, document, dev overlay, form action. */
export function pageHandlers(page: Page, file: string, layouts: readonly Layout[], settings: ServeSettings): PageHandlers {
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
  const component = withLayouts(page.component as ComponentType<object>, layouts);
  const classes: ClassPaths = settings.overlay && page.props !== undefined ? schemaDataClasses(page.props) : {};
  const titleOf = (props: unknown): string => {
    const title = page.title;
    if (typeof title === 'function') return (title as (value: unknown) => string)(props);
    return title ?? settings.title;
  };

  const render = async (ctx: PageContext, status = 200, form?: FormState): Promise<Response> => {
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
    const html = renderPage(component as never, form === undefined ? props : { ...props, form }, {
      title: titleOf(props),
      lang: settings.lang,
      assets: settings.assets,
      document: settings.document,
      head: settings.head,
      after,
    });
    return ctx.status(status).html(html);
  };

  const action = page.action;
  if (action === undefined) return { render };
  const post = async (ctx: PageContext): Promise<Response> => {
    const request = ctx.req as Request;
    assertSameOrigin(request, settings.origins);
    const fields = await readForm(request, settings.formLimit);
    const values = (): Record<string, string> => echoValues(action.input, fields);
    const checked = await validateForm(action.input, fields);
    if ('errors' in checked) return render(ctx, 422, { errors: checked.errors, values: values() });
    const result = await action.handle(ctx, checked.value as never);
    if (result instanceof Response) return result;
    if (isActionError(result)) return render(ctx, result.status, { errors: result.errors, values: values() });
    // Post, redirect, get: a reload does not post the form again.
    const url = new URL(request.url);
    return ctx.redirect(url.pathname.replace(/^\/+/, '/') + url.search, 303);
  };
  return { render, post };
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
