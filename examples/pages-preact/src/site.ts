import { createApp } from '@tupik/core';
import type { TupikContext } from '@tupik/core';
import { createPages } from '@tupik/pages';
import type { PageAssets } from '@tupik/pages';
import { DEMO_SESSION, SESSION_COOKIE } from './session.js';

/** Principal produced by the demo `authenticate` (not a real user store). */
export interface DemoPrincipal {
  readonly id: string;
  readonly name: string;
}

// DEMO ONLY: any request carrying the cookie of the sign-in page is Ana. Replace with a real session lookup.
const DEMO_PRINCIPAL: DemoPrincipal = { id: 'u1', name: 'Ana' };

/** DEMO `authenticate`: reads the `session` cookie; `session=demo` → `{ id: 'u1', name: 'Ana' }`, else anonymous. */
function authenticate(ctx: TupikContext<Record<string, unknown>, Record<string, unknown>>): DemoPrincipal | null {
  return ctx.cookie(SESSION_COOKIE) === DEMO_SESSION ? DEMO_PRINCIPAL : null;
}

/**
 * App wiring shared by `src/app.ts` (Vite/Workers) and the tests: `createApp({ authenticate })` + `createPages`.
 * `pages` maps glob keys (`/pages/...`) to page modules; `assets` links the client bundle; `dev` shows the overlay.
 */
export function createSite(pages: Readonly<Record<string, unknown>>, assets: PageAssets, dev = false) {
  const app = createApp({ authenticate });
  const site = createPages({
    pages,
    assets,
    title: 'Tupik Pages',
    head: { links: [{ rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' }] },
    // Cross-document view transitions and hover prefetch, with no JavaScript.
    viewTransitions: true,
    prefetch: 'hover',
    // While developing, a panel on each page shows its access rule and what the cut removed.
    overlay: dev,
  });
  // A browser that opens an authenticated page without a session goes to the sign-in page; API clients keep the JSON 401.
  app.onSend((ctx, response) => {
    if (response.status !== 401 || ctx.req.method !== 'GET' || !ctx.req.headers.get('accept')?.includes('text/html')) return;
    return Response.redirect(new URL('/sign-in', ctx.req.url), 303);
  });
  // `pages/_404.tsx` for unmatched browser requests; API clients still get the JSON 404.
  app.register(site).notFound(site.notFound);
  return app;
}
