import { createApp } from '@tupik/core';
import type { TupikContext } from '@tupik/core';
import { createPages } from '@tupik/pages';
import type { PageAssets } from '@tupik/pages';

/** Principal produced by the demo `authenticate` (not a real user store). */
export interface DemoPrincipal {
  readonly id: string;
  readonly name: string;
}

// DEMO ONLY: any request carrying `session=demo` is Ana. Replace with a real session lookup.
const DEMO_PRINCIPAL: DemoPrincipal = { id: 'u1', name: 'Ana' };

/** DEMO `authenticate`: reads the `session` cookie; `session=demo` → `{ id: 'u1', name: 'Ana' }`, else anonymous. */
function authenticate(ctx: TupikContext<Record<string, unknown>, Record<string, unknown>>): DemoPrincipal | null {
  return ctx.cookie('session') === 'demo' ? DEMO_PRINCIPAL : null;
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
    // Cross-document view transitions and hover prefetch, with no JavaScript.
    viewTransitions: true,
    prefetch: 'hover',
    // While developing, a panel on each page shows its access rule and what the cut removed.
    overlay: dev,
  });
  // `pages/_404.tsx` for unmatched browser requests; API clients still get the JSON 404.
  app.register(site).notFound(site.notFound);
  return app;
}
