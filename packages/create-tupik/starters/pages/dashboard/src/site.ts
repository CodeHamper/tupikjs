import { createApp } from '@tupik/core';
import type { TupikContext } from '@tupik/core';
import { createPages } from '@tupik/pages';
import type { PageAssets } from '@tupik/pages';
import { api } from './api.js';
import { SITE } from './config.js';
import { DEMO_SESSION, SESSION_COOKIE } from './session.js';

/** The signed-in person produced by the demo `authenticate`. */
interface Visitor {
  readonly id: string;
  readonly name: string;
}

const DEMO_VISITOR: Visitor = { id: 'u1', name: 'Carla' };

// DEMO ONLY: the cookie set by the sign-in page makes the visitor Carla. Replace with a real session lookup.
function authenticate(ctx: TupikContext<Record<string, unknown>, Record<string, unknown>>): Visitor | null {
  return ctx.cookie(SESSION_COOKIE) === DEMO_SESSION ? DEMO_VISITOR : null;
}

// Before first paint: apply the saved theme, so a dark visitor never sees a light flash. Nothing else runs here.
const THEME_SCRIPT = "(function(){try{var t=localStorage.getItem('theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}})();";

/** App wiring shared by `src/app.ts` (Vite and Workers) and the tests: `authenticate` plus the file-routed pages. */
export function createSite(pages: Readonly<Record<string, unknown>>, assets: PageAssets) {
  const app = createApp({ authenticate });
  const content = createPages({
    pages,
    assets,
    title: SITE.name,
    lang: 'en',
    htmlAttrs: { 'data-theme': 'light' },
    head: { scripts: [{ inline: THEME_SCRIPT }], links: [{ rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' }] },
    viewTransitions: true,
    prefetch: 'hover',
    headers: {
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    },
    sitemap: { origin: SITE.origin },
    redirects: { '/dashboard': '/' },
  });
  // Unknown pages a browser asks for render _404 (HTML); API clients still get the JSON 404.
  // A browser that opens a signed-in page without a session goes to the sign-in page; API clients keep the JSON 401.
  app.onSend((ctx, response) => {
    if (response.status !== 401 || ctx.req.method !== 'GET' || !ctx.req.headers.get('accept')?.includes('text/html')) return;
    return Response.redirect(new URL('/sign-in', ctx.req.url), 303);
  });
  return app.register(api).register(content).notFound(content.notFound);
}
