import { createApp } from '@tupik/core';
import { createPages } from '@tupik/pages';
import type { PageAssets } from '@tupik/pages';
import { SITE } from './config.js';
import { docs } from './content/collection.js';
import { feeds } from './feeds.js';
import { THEME_ATTRS, THEME_SCRIPT, THEME_TOGGLE_SCRIPT } from './theme.js';

/** App wiring shared by `src/app.ts` (Vite and Workers) and the tests: file-routed pages, feeds and the static copies. */
export function createSite(pages: Readonly<Record<string, unknown>>, assets: PageAssets) {
  const app = createApp();
  const site = createPages({
    pages,
    assets,
    title: SITE.name,
    lang: 'en',
    htmlAttrs: THEME_ATTRS,
    head: {
      description: SITE.tagline,
      scripts: [{ inline: THEME_SCRIPT }, { inline: THEME_TOGGLE_SCRIPT }],
      links: [{ rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' }],
    },
    headers: {
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    },
    sitemap: { origin: SITE.origin },
    // llms.txt and the search index come from the feeds module; every page also gets a `.md` copy.
    staticPaths: () => ['/llms.txt', '/search.json', ...docs.all().map((entry) => `/docs/${entry.slug}.md`)],
    viewTransitions: true,
    prefetch: 'hover',
  });
  app.register(feeds).register(site).notFound(site.notFound);
  return app;
}
