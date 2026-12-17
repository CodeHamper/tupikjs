import { describe, expect, it } from 'vitest';
import type { PageAssets } from '@tupik/pages';
import { uiMeta } from '@site-data/ui';
import { createSite } from '../src/site.js';
import layout from '../src/pages/_layout.js';
import notFoundPage from '../src/pages/_404.js';
import homePage from '../src/pages/index.js';
import frameworkPage from '../src/pages/framework/index.js';
import pagesPage from '../src/pages/pages/index.js';
import uiPage from '../src/pages/ui/index.js';
import { paths } from '../src/static/landing.js';

// The page modules are imported directly (no Vite); keys match `import.meta.glob('./pages/**/*.tsx')`.
const PAGES = {
  '/pages/index.tsx': homePage,
  '/pages/framework/index.tsx': frameworkPage,
  '/pages/pages/index.tsx': pagesPage,
  '/pages/ui/index.tsx': uiPage,
  '/pages/_layout.tsx': layout,
  '/pages/_404.tsx': notFoundPage,
} as const;

const NO_ASSETS: PageAssets = {};

function makeApp() {
  return createSite(PAGES, NO_ASSETS);
}

async function get(path: string) {
  return makeApp().fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
}

interface RouteCase {
  readonly path: string;
  readonly title: string;
  readonly en: readonly string[];
  readonly pt: readonly string[];
}

const ROUTES: readonly RouteCase[] = [
  {
    path: '/',
    title: 'Tupik: the TypeScript web framework that is secure by default',
    en: ['The TypeScript web framework', 'that is secure by default.', 'Three products, one set of rules.'],
    pt: ['O framework web TypeScript', 'seguro por padrão.', 'Três produtos, um conjunto de regras.'],
  },
  {
    path: '/framework/',
    title: 'Tupik framework: TypeScript APIs that are secure by construction',
    en: ['Secure by construction.', 'One request, four checks'],
    pt: ['Seguro por construção.', 'Uma requisição, quatro checagens'],
  },
  {
    path: '/pages/',
    title: 'Tupik Pages: static sites, islands and server pages in TypeScript',
    en: ['Pages that answer to the route.', 'pages/users/[id].tsx'],
    pt: ['Páginas que respondem à rota.', 'Uma página é um arquivo'],
  },
  {
    path: '/ui/',
    title: uiMeta.title.en,
    en: ['Interfaces that look designed.', 'Your brand in one attribute.'],
    pt: ['Interfaces que parecem desenhadas.', 'Sua marca num atributo.'],
  },
];

describe('landing routes', () => {
  for (const route of ROUTES) {
    it(`renders ${route.path} with the title, both languages and canonical`, async () => {
      const res = await get(route.path);
      expect(res.status).toBe(200);
      const html = await res.text();

      expect(html).toContain(`<title>${route.title}</title>`);
      for (const text of route.en) expect(html).toContain(text);
      for (const text of route.pt) expect(html).toContain(text);
      expect(html).toContain(`rel="canonical" href="https://tupik.org${route.path}"`);
      expect(html).toContain('lang="pt-BR"');
    });
  }
});

describe('landing icons and code blocks', () => {
  for (const route of ROUTES) {
    it(`uses the shared icon sprite and the install block on ${route.path}`, async () => {
      const html = await (await get(route.path)).text();
      expect(html).toContain('<use href="/ui/assets/icons.svg#i-');
      expect(html).not.toContain('▪');
      expect(html).not.toContain('✓');
      expect(html).not.toContain('▤');
      expect(html).toContain('class="code-block landing-install"');
      expect(html).toContain('<span>terminal</span>');
      expect(html).toContain('class="btn btn-ghost btn-xs doc-copy"');
      expect(html).toContain('data-copy');
    });
  }

  it('uses the expected icon names where the design calls for them', async () => {
    const framework = await (await get('/framework/')).text();
    for (const name of ['arrow-right', 'shield-check', 'check-circle']) {
      expect(framework).toContain(`#i-${name}`);
    }

    const home = await (await get('/')).text();
    expect(home).toContain('#i-check');

    const ui = await (await get('/ui/')).text();
    for (const name of ['layout', 'chart-line', 'users', 'credit-card', 'settings', 'file-text']) {
      expect(ui).toContain(`#i-${name}`);
    }
    expect(ui).toContain('aria-label="Copy Prompt code"');
  });
});

describe('landing static routes', () => {
  it('lists every landing route with a trailing slash', () => {
    expect(paths()).toEqual(['/', '/framework/', '/pages/', '/examples/', '/ui/']);
    expect(paths().every((route) => route === '/' || route.endsWith('/'))).toBe(true);
  });
});
