import { describe, expect, it } from 'vitest';
import type { PageAssets } from '@tupik/pages';
import { PACKAGES_PATH, packageLandings, packagePath } from '../src/data/package-pages/index.js';
import { catalogGroupOf, catalogGroups } from '../src/data/package-pages/catalog.js';
import { MENU_TEXT_MAX, menuTexts } from '../src/data/package-pages/menu-text.js';
import { PRODUCT_FAMILY_BY_GROUP } from '../src/data/families.js';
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

async function html(path: string): Promise<string> {
  const response = await createSite(PAGES, NO_ASSETS).fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
  return response.text();
}

/** Trecho do HTML entre a abertura de um elemento (achada por `marker`) e o fechamento `close`. */
function slice(source: string, marker: string, close: string): string {
  const start = source.indexOf(marker);
  expect(start, marker).toBeGreaterThanOrEqual(0);
  return source.slice(start, source.indexOf(close, start));
}

describe('packages navigation', () => {
  it('header menu is a disclosure button that links every landing and the index', async () => {
    const page = await html(packagePath('core'));
    const header = slice(page, '<header class="site-header"', '</header>');
    expect(header).toMatch(/<button[^>]*class="nav-menu__toggle"[^>]*aria-expanded="false"/);
    expect(header).toContain('aria-controls="packages-menu"');
    expect(header).toContain('id="packages-menu"');
    for (const landing of packageLandings) expect(header).toContain(`href="${packagePath(landing.slug)}"`);
    expect(header).toContain(`href="${PACKAGES_PATH}"`);
    expect(header).toContain('data-current="true"');
  });

  it('footer links each catalog group with its family and package count, plus the index', async () => {
    const page = await html(PACKAGES_PATH);
    const footer = slice(page, '<nav class="site-footer__packages"', '</nav>');
    for (const group of catalogGroups) {
      expect(footer).toContain(`data-family="${PRODUCT_FAMILY_BY_GROUP[group.id]}"`);
      expect(footer).toContain(`href="${group.href}"`);
      expect(footer).toContain(group.title.en);
      expect(footer).toContain(`<span class="site-footer__group-count">${group.items.length}</span>`);
    }
    expect(footer).toContain(`href="${PACKAGES_PATH}"`);
  });

  it('menu groups carry their family, and every item has a short description', async () => {
    const page = await html(PACKAGES_PATH);
    const menu = slice(page, 'id="packages-menu"', '</header>');
    for (const group of catalogGroups) {
      expect(menu).toMatch(new RegExp(`data-group="${group.id}"[^>]*data-family="${PRODUCT_FAMILY_BY_GROUP[group.id]}"`));
      for (const item of group.items) {
        const text = menuTexts[item.name];
        expect(text, item.name).toBeDefined();
        for (const value of [text!.en, text!.pt]) {
          expect(value.length, value).toBeLessThanOrEqual(MENU_TEXT_MAX);
          expect(value, value).not.toMatch(/[—–]/);
        }
      }
    }
  });

  it('each landing lists the other packages of its group', async () => {
    for (const landing of packageLandings) {
      const group = catalogGroupOf(landing.name);
      expect(group, landing.name).toBeDefined();
      const others = group!.items.filter((item) => item.name !== landing.name);
      if (others.length === 0) continue;
      const related = slice(await html(packagePath(landing.slug)), 'id="related"', '</section>');
      expect(related).toContain(`More in ${group!.title.en}`);
      for (const item of others) expect(related).toContain(`href="${item.href}"`);
      expect(related).not.toContain(`href="${packagePath(landing.slug)}"`);
    }
  });

  it('the index jumps to a section per group', async () => {
    const page = await html(PACKAGES_PATH);
    for (const group of catalogGroups) {
      expect(page).toContain(`href="#${group.id}"`);
      expect(page).toContain(`id="${group.id}"`);
    }
  });
});

describe('packages menu styles', () => {
  it('sizes its own icons, since docs pages and /metrics/ do not load the Tupik UI stylesheet', async () => {
    const { readFile } = await import('node:fs/promises');
    const css = await readFile(new URL('../src/styles/site-nav.css', import.meta.url), 'utf8');
    const rule = slice(css, '.nav-menu .icon {', '}');
    expect(rule).toMatch(/width:\s*1rem/);
    expect(rule).toMatch(/height:\s*1rem/);
    expect(rule).toMatch(/fill:\s*none/);
    expect(rule).toMatch(/stroke:\s*currentColor/);
  });
});
