import { h } from 'preact';
import type { ComponentType, VNode } from 'preact';
import { isLayout, isPage } from './page.js';
import type { Layout, LayoutPage, Page } from './page.js';
import { relativeTo } from './routes.js';

/** The special files next to the pages: folder layouts and the error pages of the root. */
export interface SpecialFiles {
  /** Layout of each folder, keyed by the folder path relative to the pages root (`''` for the root). */
  readonly layouts: ReadonlyMap<string, Layout>;
  readonly notFound: Page | undefined;
  readonly error: Page | undefined;
}

const LAYOUT_FILE = /^(.*?)_layout\.(tsx|jsx|ts|js|mts|mjs)$/;
const ERROR_FILE = /^_(404|500)\.(tsx|jsx|ts|js|mts|mjs)$/;

/**
 * Finds `_layout` files that default-export `defineLayout(...)` and the root `_404` / `_500` pages. A `_layout` with
 * no default layout (a plain shared component) is left alone, as before.
 */
export function specialFiles(modules: Readonly<Record<string, unknown>>, root: string): SpecialFiles {
  const layouts = new Map<string, Layout>();
  let notFound: Page | undefined;
  let error: Page | undefined;
  for (const [file, mod] of Object.entries(modules)) {
    const relative = relativeTo(file, root);
    if (relative === undefined) continue;
    const value = defaultOf(mod);
    const layout = LAYOUT_FILE.exec(relative);
    if (layout && isLayout(value)) {
      layouts.set((layout[1] ?? '').replace(/\/$/, ''), value);
      continue;
    }
    const special = ERROR_FILE.exec(relative);
    if (special === null) continue;
    if (!isPage(value)) throw new Error(`pages: "${file}" must export default definePage({ ... })`);
    if (value.load !== undefined) throw new Error(`pages: "${file}" is an error page and cannot load data`);
    if (special[1] === '404') notFound = value;
    else error = value;
  }
  return { layouts, notFound, error };
}

/** Layouts that wrap a page file, outermost first. */
export function layoutsFor(relative: string, layouts: ReadonlyMap<string, Layout>): Layout[] {
  const parts = relative.split('/').slice(0, -1);
  const found: Layout[] = [];
  for (let depth = 0; depth <= parts.length; depth++) {
    const layout = layouts.get(parts.slice(0, depth).join('/'));
    if (layout !== undefined) found.push(layout);
  }
  return found;
}

/** The page component inside its layouts, which receive the page they describe. */
export function withLayouts<P>(component: ComponentType<P>, layouts: readonly Layout[], page: LayoutPage): ComponentType<P> {
  if (layouts.length === 0) return component;
  return (props: P): VNode =>
    layouts.reduceRight<VNode>(
      (inner, layout) => h(layout, { page }, inner) as VNode,
      h(component as ComponentType<object>, props as object) as VNode,
    );
}

function defaultOf(mod: unknown): unknown {
  return typeof mod === 'object' && mod !== null && 'default' in mod ? (mod as { default: unknown }).default : mod;
}
