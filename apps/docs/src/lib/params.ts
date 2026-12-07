import type { PageContext } from '@tupik/pages';

/** Read a string route parameter from the page context. */
export function stringParam(ctx: PageContext, name: string): string {
  const value = ctx.params[name];
  return typeof value === 'string' ? value : '';
}
