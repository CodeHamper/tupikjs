import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { PageAssets } from '@tupik/pages';
import { createSite } from '../src/site.js';
import indexPage from '../src/pages/index.js';
import docsPage from '../src/pages/docs/[...path].js';
import uiDocPage from '../src/pages/ui/docs/[slug].js';
import uiDocMarkdown from '../src/pages/ui/docs/[slug].md.js';
import uiDocMarkdownPt from '../src/pages/ui/docs/[slug].pt-BR.md.js';
import metricsPage from '../src/pages/metrics.js';
import { buildMetrics } from '../src/lib/metrics.js';
import downloads from '../src/data/downloads.json';
import layout from '../src/pages/_layout.js';
import docsLayout from '../src/pages/docs/_layout.js';
import notFoundPage from '../src/pages/_404.js';

// The page modules are imported directly (no Vite); keys match `import.meta.glob('./pages/**/*.tsx')`.
const PAGES = {
  '/pages/index.tsx': indexPage,
  '/pages/docs/[...path].tsx': docsPage,
  '/pages/docs/_layout.tsx': docsLayout,
  '/pages/ui/docs/[slug].tsx': uiDocPage,
  '/pages/ui/docs/[slug].md.tsx': uiDocMarkdown,
  '/pages/ui/docs/[slug].pt-BR.md.tsx': uiDocMarkdownPt,
  '/pages/metrics.tsx': metricsPage,
  '/pages/_layout.tsx': layout,
  '/pages/_404.tsx': notFoundPage,
} as const;

const NO_ASSETS: PageAssets = {};
const SITE_DIR = resolve(import.meta.dirname, '..');
const SITEMAP = resolve(SITE_DIR, 'dist/client/sitemap.xml');

function makeApp() {
  return createSite(PAGES, NO_ASSETS);
}

async function get(path: string) {
  return makeApp().fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
}

function ensureBuild(): string {
  if (!existsSync(SITEMAP)) {
    execSync('pnpm --filter @tupik/docs build', { cwd: resolve(SITE_DIR, '../..'), stdio: 'pipe' });
  }
  return readFileSync(SITEMAP, 'utf8');
}

describe('pilot site', () => {
  it('renders the landing page in both languages', async () => {
    const res = await get('/');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<title>Tupik: the TypeScript web framework that is secure by default</title>');
    expect(html).toContain('data-title-pt="Tupik: o framework web TypeScript seguro por padrão"');
    expect(html).toContain('The TypeScript web framework');
    expect(html).toContain('O framework web TypeScript');
  });

  it('renders the security guide from contentGuides', async () => {
    const res = await get('/docs/security/');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<title>Security model · Tupik docs</title>');
    expect(html).toContain('Tupik turns the rules');
    expect(html).toContain('O Tupik transforma as regras');
    expect(html).toContain('Access rules');
    expect(html).toContain('Regras de acesso');
  });

  it('renders the buttons UI documentation', async () => {
    const res = await get('/ui/docs/buttons/');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<title>Buttons · Tupik UI</title>');
    expect(html).toContain('Buttons');
    expect(html).toContain('Botões');
    expect(html).toContain('Variants');
    expect(html).toContain('Variantes');
    expect(html).toContain('data-set-lang="pt-BR"');
  });

  it('renders the metrics page with package rows grouped by family', async () => {
    const res = await get('/metrics/');
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain('<title>Tupik metrics: npm downloads of every package</title>');
    expect(html).toContain('data-title-pt="Métricas do Tupik: downloads no npm de cada pacote"');
    expect(html).toContain('Metrics');
    expect(html).toContain('Métricas');
    expect(html).toContain('@tupik/');
    for (const family of ['framework', 'pages', 'ui']) {
      expect(html).toContain(`data-family="${family}"`);
    }
    expect(html).toContain('downloads-table__group');
    expect(html).toMatch(/data-count="\d+"/);
    expect(html).toMatch(/class="metric__condition"><code>\d{4}-\d{2}-\d{2}<\/code>/);
  });

  it('redirects routes without a trailing slash', async () => {
    for (const path of ['/docs/security', '/ui/docs/buttons', '/metrics']) {
      const res = await get(path);
      expect(res.status).toBe(308);
      expect(res.headers.get('location')).toBe(`${path}/`);
    }
  });

  it('exposes canonical, hreflang and og:url in the head', async () => {
    const html = await (await get('/docs/security/')).text();
    expect(html).toContain('rel="canonical" href="https://tupik.org/docs/security/"');
    expect(html).toContain('hreflang="en" href="https://tupik.org/docs/security/"');
    expect(html).toContain('hreflang="pt-BR" href="https://tupik.org/docs/security/?lang=pt-BR"');
    expect(html).toContain('hreflang="x-default" href="https://tupik.org/docs/security/"');
    expect(html).toContain('property="og:url" content="https://tupik.org/docs/security/"');
  });

  it('renders the 404 page for an unknown route', async () => {
    const res = await get('/nope');
    expect(res.status).toBe(404);
    const html = await res.text();
    expect(html).toContain('Page not found');
    expect(html).toContain('Página não encontrada');
  });

  it('keeps the 404 page out of search engines', async () => {
    const html = await (await get('/nope')).text();
    expect(html).toContain('<meta name="robots" content="noindex,follow">');
    expect(html).not.toContain('rel="canonical"');
    expect(html).not.toContain('hreflang=');
    expect(html).not.toContain('application/ld+json');
    expect(html).toContain('data-title-pt="Página não encontrada · Tupik"');
  });

  it('lists the four routes with a trailing slash in the sitemap', () => {
    const xml = ensureBuild();
    for (const url of [
      'https://tupik.org/',
      'https://tupik.org/docs/security/',
      'https://tupik.org/metrics/',
      'https://tupik.org/ui/docs/buttons/',
    ]) {
      expect(xml).toContain(`<loc>${url}</loc>`);
    }
  });
});

// The page test above runs on the live downloads.json, so it cannot rely on a package missing from it.
describe('metrics groups', () => {
  it('lists a public package without collected data as pending in its family', () => {
    const [missing, ...rest] = downloads.packages;
    if (!missing) throw new Error('downloads.json has no packages');
    const { groups } = buildMetrics({ ...downloads, packages: rest });
    const pending = groups.flatMap((group) => group.pending.map((pkg) => pkg.name));
    expect(pending).toContain(missing.name);
    expect(groups.flatMap((group) => group.rows.map((row) => row.name))).not.toContain(missing.name);
  });
});
