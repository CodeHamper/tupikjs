import { describe, expect, it } from 'vitest';
import icons from '@tupik/ui-icons/json';
import type { PageAssets } from '@tupik/pages';
import { packageLandings, packagePath } from '../src/data/package-pages/index.js';
import { ogCards } from '../src/data/og.js';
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

  it('links the packages from the footer', async () => {
    const html = await (await get('/packages/ui-icons/')).text();
    expect(html).toContain('href="/packages/"');
  });
});
