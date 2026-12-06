import type { ModuleBuilder } from '@tupik/core';
import type { Page, PageContext } from './page.js';
import { compareRoutes, matchRoute } from './routes.js';
import type { PageRoute } from './routes.js';
import { PageNotFound } from './serve.js';
import type { PageHandlers } from './serve.js';

/** One page in a group of files that share a router pattern (`[slug]`, `[slug].md`, ...). */
export interface RouteEntry {
  readonly route: PageRoute;
  readonly page: Page;
  readonly handlers: PageHandlers;
}

export interface AffixGroupOptions {
  readonly module: ModuleBuilder;
  readonly entries: readonly RouteEntry[];
  readonly trailingSlash: 'always' | 'never';
  readonly canonicalRedirect: (ctx: PageContext) => Response | undefined;
}

/**
 * Register a group of files that the core router cannot distinguish: `[slug]`, `[slug].md` and `[slug].pt-BR.md` all
 * become `/docs/:slug`. One handler picks the most specific matching file, strips its literal affix from the parameter
 * and answers 404 when no file matches the value.
 */
export function registerAffixGroup(options: AffixGroupOptions): void {
  const { module, entries, trailingSlash, canonicalRedirect } = options;
  const first = entries[0];
  if (first === undefined) return;
  const pattern = first.route.pattern;
  const access = first.page.access;
  for (const entry of entries) {
    if (entry.page.access !== access) {
      throw new Error(
        `pages: ${pattern} is served by files with different \`access\` rules; "${entry.route.file}" must match "${first.route.file}"`,
      );
    }
  }
  const ordered = [...entries].sort((a, b) => compareRoutes(a.route, b.route));
  const select = (ctx: PageContext): RouteEntry => {
    const params = ctx.params as Record<string, string>;
    for (const entry of ordered) {
      const matched = matchRoute(entry.route, params);
      if (matched === undefined) continue;
      ctx.params = matched;
      return entry;
    }
    throw new PageNotFound();
  };
  const variants = pattern === '/' ? [pattern] : [pattern, pattern + '/'];
  const render = async (ctx: PageContext): Promise<Response> => {
    const redirect = canonicalRedirect(ctx);
    return redirect ?? select(ctx).handlers.render(ctx);
  };
  for (const variant of variants) module.get(variant, { access, handler: render } as never);

  const postEntries = entries.filter((entry) => entry.handlers.post !== undefined);
  const firstPost = postEntries[0];
  if (firstPost === undefined) return;
  const postAccess = firstPost.page.action?.access ?? firstPost.page.access;
  for (const entry of postEntries) {
    const entryAccess = entry.page.action?.access ?? entry.page.access;
    if (entryAccess !== postAccess) {
      throw new Error(
        `pages: ${pattern} is served by actions with different \`access\` rules; "${entry.route.file}" must match "${firstPost.route.file}"`,
      );
    }
  }
  const post = async (ctx: PageContext): Promise<Response> => {
    const redirect = canonicalRedirect(ctx);
    if (redirect !== undefined) return redirect;
    const entry = select(ctx);
    if (entry.handlers.post === undefined) throw new PageNotFound();
    return entry.handlers.post(ctx);
  };
  for (const variant of variants) module.post(variant, { access: postAccess, handler: post } as never);
}
