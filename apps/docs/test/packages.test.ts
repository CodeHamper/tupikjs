import { describe, expect, it } from 'vitest';
import icons from '@tupik/ui-icons/json';
import type { PageAssets } from '@tupik/pages';
import { packageLandings, packagePath } from '../src/data/package-pages/index.js';
import { ogCards } from '../src/data/og.js';
import { catalogGroups } from '../src/data/package-pages/catalog.js';
import { publicPackages } from '../src/data/packages.js';
import { templates as TEMPLATE_CARDS } from '../src/data/templates.js';
import { createSite } from '../src/site.js';
import layout from '../src/pages/_layout.js';
import notFoundPage from '../src/pages/_404.js';
import packagesIndex from '../src/pages/packages/index.js';
import packagePage from '../src/pages/packages/[slug].js';

const PAGES = {
  '/pages/packages/index.tsx': packagesIndex,
  '/pages/packages/[slug].tsx': packagePage,
  '/pages/_layout.tsx': layout,
  '/pages/_404.tsx': notFoundPage,
} as const;

const NO_ASSETS: PageAssets = {};

async function get(path: string) {
  return createSite(PAGES, NO_ASSETS).fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
}

describe('package landings', () => {
  it('lists every landing on /packages/ with its link and install command', async () => {
    const response = await get('/packages/');
    expect(response.status).toBe(200);
    const html = await response.text();
    for (const landing of packageLandings) {
      expect(html).toContain(`href="${packagePath(landing.slug)}"`);
      expect(html).toContain(landing.install);
    }
  });

  it('renders each landing with the UI layout, its CSS and a social card', async () => {
    for (const landing of packageLandings) {
      const html = await (await get(packagePath(landing.slug))).text();
      expect(html).toContain(landing.title.en);
      expect(html).toContain(landing.install);
      expect(html).toContain('/assets/site/packages.css');
      expect(html).toContain('/assets/site/landing.css');
      expect(ogCards.some((card) => card.path === packagePath(landing.slug))).toBe(true);
    }
  });

  it('groups every public package on /packages/, with the Pages and UI homes', async () => {
    const html = await (await get('/packages/')).text();
    for (const group of catalogGroups) {
      expect(group.items.length).toBeGreaterThan(0);
      expect(html).toContain(group.title.en);
    }
    const listed = catalogGroups.flatMap((group) => group.items.map((item) => item.name));
    expect([...listed].sort()).toEqual(publicPackages.map((pkg) => pkg.name).sort());
    expect(html).toContain('href="/pages/"');
    expect(html).toContain('href="/ui/"');
  });

  it('gives every landing unique slug, real icons and docs inside the site', () => {
    const names = new Set(icons.map((icon) => icon.name));
    expect(new Set(packageLandings.map((landing) => landing.slug)).size).toBe(packageLandings.length);
    for (const landing of packageLandings) {
      expect(names.has(landing.icon), `${landing.slug} icon ${landing.icon}`).toBe(true);
      for (const item of landing.benefits.items) expect(names.has(item.icon), `${landing.slug} ${item.id}`).toBe(true);
      expect(landing.docs.href.startsWith('/')).toBe(true);
    }
  });

  it('answers 404 for a package without a landing', async () => {
    expect((await get('/packages/not-a-package/')).status).toBe(404);
  });

  it('ui-icons ships the explorer with every icon of the installed set and the comparison', async () => {
    const html = await (await get('/packages/ui-icons/')).text();
    expect(html).toContain('icon-explorer');
    expect(html).toContain(`${icons.length} stroke icons`);
    for (const icon of icons.slice(0, 5)) expect(html).toContain(`#i-${icon.name}`);
    expect(html).toContain('comparison__table');
    expect(html).toContain('@tupik/ui-icons');
  });

  it('mounts the live demo of the motion, blocks and charts landings with their own island', async () => {
    const demos = { 'ui-motion': 'motion-demo', 'ui-blocks': 'blocks-demo', 'ui-charts': 'charts-demo' } as const;
    for (const [slug, island] of Object.entries(demos)) {
      const html = await (await get(`/packages/${slug}/`)).text();
      expect(html, slug).toContain(`data-island="${island}"`);
      expect(html, slug).not.toContain('data-island="icon-explorer"');
    }
    const blocks = await (await get('/packages/ui-blocks/')).text();
    for (const file of ['heroes/hero-center.html', 'dashboard/dashboard-chart.html', 'cta/cta-band.html']) {
      expect(blocks, file).toContain(file);
    }
  });

  it('links the packages from the footer', async () => {
    const html = await (await get('/packages/ui-icons/')).text();
    expect(html).toContain('href="/packages/"');
  });

  it('shows every template on the create-tupik landing, with the filters island and the cards CSS', async () => {
    const html = await (await get('/packages/create-tupik/')).text();
    expect(html).toContain('data-island="template-filters"');
    expect(html).toContain('/assets/site/examples-cards.css');
    expect(html).toContain('/assets/site/examples.css');
    for (const template of TEMPLATE_CARDS) expect(html).toContain(`data-template-slug="${template.slug}"`);
    expect(html).toContain('href="/examples/"');
    // Os guias de deploy apontam para as âncoras da vitrine, nunca para âncoras mortas nesta página.
    expect(html).toContain('href="/examples/#deploy-');
    expect(html).not.toContain('href="#deploy-');
    expect(html).toContain('landing, blog, docs, dashboard');
  });
});
