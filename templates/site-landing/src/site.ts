import { createApp, createModule } from '@tupik/core';
import type { TupikContext } from '@tupik/core';
import { createPages } from '@tupik/pages';
import type { PageAssets } from '@tupik/pages';
import { SITE } from './config.js';
import { llmsTxt } from './data/llms.js';
import { DEMO_SESSION, SESSION_COOKIE } from './session.js';
import { THEME_SCRIPT } from './theme-script.js';

/** The signed-in person produced by the demo `authenticate`. */
export interface Visitor {
  readonly id: string;
  readonly name: string;
}

// DEMO ONLY: the cookie set by the sign-in page makes the visitor Ana. Replace with a real session lookup.
const DEMO_VISITOR: Visitor = { id: 'u1', name: 'Ana' };

function authenticate(ctx: TupikContext<Record<string, unknown>, Record<string, unknown>>): Visitor | null {
  return ctx.cookie(SESSION_COOKIE) === DEMO_SESSION ? DEMO_VISITOR : null;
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
    head: { description: SITE.tagline, scripts: [{ inline: THEME_SCRIPT }], links: [{ rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' }] },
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
  // A browser that opens the account without a session goes to the sign-in page; API clients keep the JSON 401.
  app.onSend((ctx, response) => {
    if (response.status !== 401 || ctx.req.method !== 'GET' || !ctx.req.headers.get('accept')?.includes('text/html')) return;
    return Response.redirect(new URL('/sign-in', ctx.req.url), 303);
  });
  app.register(site).notFound(site.notFound);
  return app;
}
