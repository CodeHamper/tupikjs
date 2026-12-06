import type { FileMap } from '../templates.js';

/** Files every Pages theme shares: tooling, the app wiring, the three entries and the layout components. */

export const SHARED_FILES: FileMap = {
  'vite.config.ts': `import { defineConfig } from 'vite';
import { tupikPages } from '@tupik/pages/vite';

// Vite serves the pages in dev and builds dist/client + dist/server/server.mjs.
export default defineConfig({
  plugins: [tupikPages()],
});
`,
  'src/styles.ts': `// Tupik UI: tokens, layout, components, then the marketing blocks (hero, pricing, footer).
import '@tupik/ui/css';
import '@tupik/ui-blocks/css';
`,
  'src/site.ts': `import { createApp } from '@tupik/core';
import type { TupikContext } from '@tupik/core';
import { createPages } from '@tupik/pages';
import type { PageAssets } from '@tupik/pages';
import { SITE } from './config.js';

/** The signed-in person produced by the demo \`authenticate\`. */
export interface Visitor {
  readonly id: string;
  readonly name: string;
}

// DEMO ONLY: a request carrying \`session=demo\` is Ana. Replace with a real session lookup.
const DEMO_VISITOR: Visitor = { id: 'u1', name: 'Ana' };

function authenticate(ctx: TupikContext<Record<string, unknown>, Record<string, unknown>>): Visitor | null {
  return ctx.cookie('session') === 'demo' ? DEMO_VISITOR : null;
}

/** App wiring shared by \`src/app.ts\` (Vite and Workers) and the tests: \`authenticate\` plus the file-routed pages. */
export function createSite(pages: Readonly<Record<string, unknown>>, assets: PageAssets) {
  const app = createApp({ authenticate });
  app.register(createPages({ pages, assets, title: SITE.name }));
  return app;
}
`,
  'src/app.ts': `import assets from 'virtual:tupik-pages/assets';
import { createSite } from './site.js';

// In dev the stylesheet is linked by the client entry, which pages without islands never load: link it on every page.
const pageAssets = import.meta.env.DEV ? { ...assets, always: [...(assets.always ?? []), '/src/styles.ts'] } : assets;

/** Every .tsx under src/pages becomes a GET route; each page declares its own \`access\`. */
export const app = createSite(import.meta.glob('./pages/**/*.tsx', { eager: true }), pageAssets);
`,
  'src/server.ts': `import { app } from './app.js';

// Vite server entry (and a Workers module): the default export answers \`fetch\`.
export default { fetch: (request: Request): Promise<Response> => app.fetch(request) };
`,
  'src/client.ts': `import './styles.js';
import { hydrateIslands } from '@tupik/pages/client';

// Client entry (built by Vite): hydrate every island on the page from src/islands/.
void hydrateIslands(import.meta.glob('./islands/*.tsx'));
`,
  'src/node.ts': `import { serve } from '@tupik/node';
import { withStatic } from '@tupik/pages/node';
// @ts-ignore -- built server bundle (\`vite build\` writes dist/server/server.mjs) ships no types.
import app from '../dist/server/server.mjs';

// Node production entry: serve dist/client statics, fall back to the app.
const port = Number(process.env['PORT'] ?? 3000);
serve(withStatic(app as { fetch(request: Request): Promise<Response> }, { dir: 'dist/client' }), { port });
console.log('Tupik Pages listening on http://localhost:' + port);
`,
  'src/components/Navbar.tsx': `export interface NavLink {
  readonly href: string;
  readonly label: string;
}

interface NavbarProps {
  readonly brand: string;
  readonly links: readonly NavLink[];
  /** href of the current page. */
  readonly current: string;
}

function NavItems({ links, current }: Pick<NavbarProps, 'links' | 'current'>) {
  return (
    <>
      {links.map((link) => (
        <a key={link.href} class="nav-link" href={link.href} aria-current={link.href === current ? 'page' : undefined}>
          {link.label}
        </a>
      ))}
    </>
  );
}

export function Navbar({ brand, links, current }: NavbarProps) {
  return (
    <header class="navbar">
      <div class="container navbar-inner">
        <a class="navbar-brand" href="/">
          {brand}
        </a>
        <nav class="navbar-links" aria-label="Main">
          <NavItems links={links} current={current} />
        </nav>
        <div class="navbar-actions">
          <details class="navbar-mobile">
            <summary class="btn btn-ghost btn-icon" aria-label="Open menu">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </summary>
            <nav class="navbar-mobile-panel" aria-label="Main (mobile)">
              <NavItems links={links} current={current} />
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
`,
  'src/components/Footer.tsx': `import type { NavLink } from './Navbar.js';

export interface FooterGroup {
  readonly title: string;
  readonly links: readonly NavLink[];
}

interface FooterProps {
  readonly brand: string;
  readonly tagline: string;
  readonly groups: readonly FooterGroup[];
}

export function Footer({ brand, tagline, groups }: FooterProps) {
  return (
    <footer class="footer">
      <div class="container footer-grid">
        <div class="stack stack-sm">
          <a class="navbar-brand" href="/">
            {brand}
          </a>
          <p class="text-muted text-sm">{tagline}</p>
        </div>
        {groups.map((group) => (
          <nav key={group.title} class="footer-links" aria-label={group.title}>
            <p class="footer-title">{group.title}</p>
            {group.links.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>
        ))}
      </div>
      <div class="container footer-bottom">
        <span>
          © {new Date().getFullYear()} {brand}
        </span>
      </div>
    </footer>
  );
}
`,
  'src/components/Layout.tsx': `import type { ComponentChildren } from 'preact';
import { FOOTER_GROUPS, NAV_LINKS, SITE } from '../config.js';
import { Footer } from './Footer.js';
import { Navbar } from './Navbar.js';

/** Navbar, content and footer around every page. \`current\` is the href highlighted in the navbar. */
export function Layout({ current, children }: { readonly current: string; readonly children: ComponentChildren }) {
  return (
    <>
      <a class="skip-link" href="#content">
        Skip to content
      </a>
      <Navbar brand={SITE.name} links={NAV_LINKS} current={current} />
      <main id="content">{children}</main>
      <Footer brand={SITE.name} tagline={SITE.tagline} groups={FOOTER_GROUPS} />
    </>
  );
}
`,
};

/** Reads a route param inside a loader; only the themes with parameterized pages (blog, docs) ship it. */
export const PARAMS_FILES: FileMap = {
  'src/params.ts': `import type { PageContext } from '@tupik/pages';

/** Read a string route param from \`ctx.params\` (typed \`unknown\`); \`undefined\` when absent or not a string. */
export function stringParam(ctx: PageContext, name: string): string | undefined {
  const params: unknown = ctx.params;
  if (typeof params !== 'object' || params === null) return undefined;
  const value = (params as Record<string, unknown>)[name];
  return typeof value === 'string' ? value : undefined;
}
`,
};
