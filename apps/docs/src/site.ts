import { createApp } from '@tupik/core';
import { createPages } from '@tupik/pages';
import type { PageAssets } from '@tupik/pages';
import { SITE_URL } from '@site-data/site';
import { GLOBAL_HEAD, GLOBAL_HTML_ATTRS } from './lib/head.js';
import type { SiteServices } from './lib/site-services.js';
import { staticPaths } from './static/index.js';

/** Build the app and register the file-based pages. */
export function createSite(pages: Readonly<Record<string, unknown>>, assets: PageAssets, dev = false) {
  // A Markdown twin is written from the HTML its page renders, so the routes can ask this same app for a page.
  const services: SiteServices = {
    pageHtml: async (path: string): Promise<string | undefined> => {
      const response = await app.fetch(new Request(`${SITE_URL}${path}`, { headers: { accept: 'text/html' } }));
      if (response.status !== 200 || !(response.headers.get('content-type') ?? '').includes('text/html')) return undefined;
      return response.text();
    },
  };
  const app = createApp<Record<string, unknown>>({ services: { ...services } });
  const site = createPages({
    pages,
    assets,
    lang: 'en',
    title: 'Tupik',
    trailingSlash: 'always',
    htmlAttrs: GLOBAL_HTML_ATTRS,
    head: GLOBAL_HEAD,
    viewTransitions: true,
    prefetch: 'hover',
    redirects: { '/ui/docs': '/ui/docs/getting-started/', '/ui/docs/': '/ui/docs/getting-started/' },
    staticPaths,
    overlay: dev,
    // The example frames under /ui/examples/ are `noindex` previews embedded in the docs, not pages to list.
    sitemap: { origin: SITE_URL, exclude: (path) => path.startsWith('/ui/examples/') },
  });
  app.register(site).notFound(site.notFound);
  return app;
}
