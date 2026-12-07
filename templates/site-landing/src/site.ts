import { createApp } from '@tupik/core';
import type { TupikContext } from '@tupik/core';
import { createPages } from '@tupik/pages';
import type { PageAssets } from '@tupik/pages';
import { SITE } from './config.js';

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

/** App wiring shared by `src/app.ts` (Vite and Workers) and the tests: `authenticate` plus the file-routed pages. */
export function createSite(pages: Readonly<Record<string, unknown>>, assets: PageAssets) {
  const app = createApp({ authenticate });
  app.register(createPages({ pages, assets, title: SITE.name }));
  return app;
}
