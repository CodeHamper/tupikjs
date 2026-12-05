import { compileResponseShaper, createModule } from '@tupik/core';
import type { ModuleBuilder, SchemaConverter } from '@tupik/core';
import { isPage } from './page.js';
import type { Page, PageContext } from './page.js';
import { defaultDocument, renderPage } from './render.js';
import type { DocumentParts, PageAssets } from './render.js';
import { pageRoutes } from './routes.js';

export { definePage, isPage } from './page.js';
export type { DataPage, LoaderResult, Page, PageContext, PageDefinition, PageProps, StaticPage } from './page.js';
export { island, serializeProps, ISLAND_TAG } from './island.js';
export type { Island } from './island.js';
export { defaultDocument, escapeHtml, renderPage } from './render.js';
export type { DocumentParts, PageAssets, RenderOptions } from './render.js';
export { fileToPattern, pageRoutes } from './routes.js';
export type { PageRoute } from './routes.js';

export interface PagesOptions {
  /** Page modules, usually `import.meta.glob('./pages/**\/*.tsx', { eager: true })`. */
  readonly pages: Readonly<Record<string, unknown>>;
  /** Folder the glob keys are relative to (default `/pages/`). */
  readonly root?: string;
  /** Scripts and styles to link, usually `virtual:tupik-pages/assets` from the Vite plugin. */
  readonly assets?: PageAssets;
  /** `<html lang>` (default `en`). */
  readonly lang?: string;
  /** Default title for pages that declare none. */
  readonly title?: string;
  /** Custom HTML shell. */
  readonly document?: (parts: DocumentParts) => string;
  /** Dev mode: loader output is validated against `props` and a returned secret field throws instead of being cut. */
  readonly dev?: boolean;
  /** Standard Schema → JSON Schema, when the props schema does not expose one (same option as `createApp`). */
  readonly schemaConverter?: SchemaConverter;
}

/**
 * Turns page files into a Tupik module of GET routes. Each route runs the page `access` rule first, then the loader;
 * the loader output is cut to the `props` schema (undeclared fields dropped, `secret` fields never rendered) before
 * the component sees it. Register the result on your app: `app.register(createPages({ pages }))`.
 */
export function createPages(options: PagesOptions): ModuleBuilder {
  const root = options.root ?? '/pages/';
  const dev = options.dev ?? false;
  const document = options.document ?? defaultDocument;
  const assets = options.assets ?? {};
  const lang = options.lang ?? 'en';
  const module = createModule();
  for (const { file, pattern } of pageRoutes(Object.keys(options.pages), root)) {
    const page = pageOf(options.pages[file], file);
    const label = `page ${file}`;
    if ((page.load === undefined) !== (page.props === undefined)) {
      throw new Error(`pages: "${file}" must declare both \`load\` and \`props\`, or neither`);
    }
    const shaper =
      page.props === undefined
        ? undefined
        : compileResponseShaper({ 200: page.props }, { mode: dev ? 'validate' : 'strip', converter: options.schemaConverter, dev, label });
    if (page.props !== undefined && shaper === undefined) {
      throw new Error(
        `pages: "${file}" has a props schema with no field list, so its loader output could not be cut; ` +
          'use a schema that exposes JSON Schema, pass schemaConverter or list the fields with classify(schema, classes, { fields })',
      );
    }
    const titleOf = (props: unknown): string => {
      const title = page.title;
      if (typeof title === 'function') return (title as (value: unknown) => string)(props);
      return title ?? options.title ?? '';
    };
    module.get(pattern, {
      access: page.access,
      handler: async (ctx: PageContext) => {
        let props: unknown = {};
        if (page.load !== undefined) {
          const data: unknown = await page.load(ctx);
          if (data instanceof Response) return data;
          props = shaper === undefined ? {} : shaper(data, 200);
        }
        return ctx.html(renderPage(page.component as never, props, { title: titleOf(props), lang, assets, document }));
      },
    } as never);
  }
  return module as unknown as ModuleBuilder;
}

function pageOf(value: unknown, file: string): Page {
  const candidate = typeof value === 'object' && value !== null && 'default' in value ? (value as { default: unknown }).default : value;
  if (!isPage(candidate)) throw new Error(`pages: "${file}" must export default definePage({ ... })`);
  return candidate;
}
