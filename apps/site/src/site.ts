import { createApp } from '@tupik/core';
import { createPages } from '@tupik/pages';
import type { PageAssets } from '@tupik/pages';
import { GLOBAL_HEAD, GLOBAL_HTML_ATTRS } from './lib/head.js';

/** Build the app and register the file-based pages. */
export function createSite(pages: Readonly<Record<string, unknown>>, assets: PageAssets, dev = false) {
  const app = createApp();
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
    overlay: dev,
    sitemap: { origin: 'https://tupik.org' },
  });
  app.register(site).notFound(site.notFound);
  return app;
}
