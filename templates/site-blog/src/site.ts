import { createApp, createModule } from '@tupik/core';
import { createPages } from '@tupik/pages';
import type { PageAssets } from '@tupik/pages';
import { SITE } from './config.js';
import { feedXml, llmsTxt } from './lib/feed.js';
import { listPosts } from './lib/posts.js';
import { THEME_ATTRS, THEME_SCRIPT, THEME_TOGGLE_SCRIPT } from './theme.js';

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

/**
 * App wiring shared by `src/app.ts` (Vite and Workers) and the tests: the file-routed pages, the feed and llms.txt.
 * No CSP: the theme scripts are inline head scripts, which a strict `script-src` would block.
 */
export function createSite(pages: Readonly<Record<string, unknown>>, assets: PageAssets) {
  const app = createApp();
  const site = createPages({
    pages,
    assets,
    lang: 'en',
    title: SITE.name,
    htmlAttrs: THEME_ATTRS,
    head: {
      description: SITE.description,
      links: [
        { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
        { rel: 'alternate', type: 'application/rss+xml', href: '/rss.xml' },
      ],
      scripts: [{ inline: THEME_SCRIPT }, { inline: THEME_TOGGLE_SCRIPT }],
    },
    headers: SECURITY_HEADERS,
    viewTransitions: true,
    prefetch: 'hover',
    sitemap: { origin: SITE.origin },
    staticPaths: () => ['/rss.xml', '/llms.txt'],
  });
  const feeds = createModule()
    .get('/rss.xml', { access: 'public', handler: () => new Response(feedXml(listPosts(), SITE), { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } }) })
    .get('/llms.txt', { access: 'public', handler: () => new Response(llmsTxt(listPosts(), SITE), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } }) });
  app.register(site, feeds).notFound(site.notFound);
  return app;
}
