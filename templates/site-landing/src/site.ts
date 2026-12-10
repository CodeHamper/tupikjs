import { createApp, createModule } from '@tupik/core';
import type { TupikContext } from '@tupik/core';
import { createPages } from '@tupik/pages';
import type { PageAssets } from '@tupik/pages';
import { SITE } from './config.js';
import { llmsTxt } from './data/llms.js';
import { THEME_SCRIPT } from './theme-script.js';

/** The signed-in person produced by the demo `authenticate`. */
export interface Visitor {
  readonly id: string;
  readonly name: string;
}

// DEMO ONLY: a request carrying `session=demo` is Ana. Replace with a real session lookup.
const DEMO_VISITOR: Visitor = { id: 'u1', name: 'Ana' };

function authenticate(ctx: TupikContext<Record<string, unknown>, Record<string, unknown>>): Visitor | null {
  return ctx.cookie('session') === 'demo' ? DEMO_VISITOR : null;
}

/** App wiring shared by `src/app.ts` (Vite and Workers) and the tests: `authenticate`, the file-routed pages and llms.txt. */
export function createSite(pages: Readonly<Record<string, unknown>>, assets: PageAssets) {
  const llms = createModule('/').get('/llms.txt', {
    access: 'public',
    handler: () => new Response(llmsTxt(), { headers: { 'content-type': 'text/plain; charset=utf-8' } }),
  });
  const app = createApp({ authenticate }).register(llms);
  const site = createPages({
    pages,
    assets,
    title: SITE.name,
    htmlAttrs: { 'data-theme': 'light' },
    head: { description: SITE.tagline, scripts: [{ inline: THEME_SCRIPT }] },
    viewTransitions: true,
    prefetch: 'hover',
    headers: {
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    },
    sitemap: { origin: SITE.origin },
    staticPaths: () => ['/llms.txt'],
  });
  app.register(site).notFound(site.notFound);
  return app;
}
