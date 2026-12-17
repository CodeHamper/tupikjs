import type { PageContext } from '@tupik/pages';

/** What the site hands to its own routes through `ctx.deps`. */
export interface SiteServices {
  /** The HTML another route of this site answers for a path, or undefined when it does not answer 200 with HTML. */
  readonly pageHtml: (path: string) => Promise<string | undefined>;
}

/** The HTML of another page of the site, rendered by the app that is serving this request. */
export async function pageHtml(ctx: PageContext, path: string): Promise<string | undefined> {
  const render = ctx.deps['pageHtml'];
  if (typeof render !== 'function') throw new Error('site: this route needs the app built by createSite (ctx.deps.pageHtml is missing)');
  return (render as SiteServices['pageHtml'])(path);
}
