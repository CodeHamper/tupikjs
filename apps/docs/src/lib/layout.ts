/** The two site layouts: the UI shell and the docs shell. */
export type SiteLayout = 'ui' | 'docs';

/** Pages rendered with the UI shell outside the `/ui/**` tree. */
const UI_ROOTS = new Set(['/', '/framework/', '/pages/', '/examples/']);

/** Normalize a request path to its trailing-slash form, ignoring query and hash. */
export function normalizePath(path: string): string {
  const pathname = path.split(/[?#]/, 1)[0] ?? '';
  return pathname.endsWith('/') ? pathname : `${pathname}/`;
}

/** `/`, `/framework/`, `/pages/`, `/examples/`, every `/ui/**` and `/packages/**` page use the UI layout; the rest use the docs layout. */
export function layoutOf(path: string): SiteLayout {
  const pathname = normalizePath(path);
  return UI_ROOTS.has(pathname) || pathname.startsWith('/ui/') || pathname.startsWith('/packages/') ? 'ui' : 'docs';
}
