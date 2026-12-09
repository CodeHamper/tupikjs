import type { PageContext } from '@tupik/pages';

/** Read a string route param from `ctx.params` (typed `unknown`); `undefined` when absent or not a string. */
export function stringParam(ctx: PageContext, name: string): string | undefined {
  const params: unknown = ctx.params;
  if (typeof params !== 'object' || params === null) return undefined;
  const value = (params as Record<string, unknown>)[name];
  return typeof value === 'string' ? value : undefined;
}
