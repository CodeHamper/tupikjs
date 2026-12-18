import { describe, expect, it } from 'vitest';
import type { PageAssets } from '@tupik/pages';
import { PACKAGES_PATH, packageLandings, packagePath } from '../src/data/package-pages/index.js';
import { catalogGroupOf, catalogGroups } from '../src/data/package-pages/catalog.js';
import { MENU_TEXT_MAX, menuTexts } from '../src/data/package-pages/menu-text.js';
import { PRODUCT_FAMILY_BY_GROUP } from '../src/data/families.js';
import { DOCS_LINKS, HEADER_CTA, PANEL_HREFS, PRODUCT_SECTIONS, RESOURCE_SECTIONS, SHOWCASE_LINKS, activeFromPath } from '../src/data/nav.js';
import { COURSE_URL, REPO_URL } from '../src/data/site.js';
import { createSite } from '../src/site.js';
import homePage from '../src/pages/index.js';
import frameworkPage from '../src/pages/framework/index.js';
import uiPage from '../src/pages/ui/index.js';
import metricsPage from '../src/pages/metrics.js';
import layout from '../src/pages/_layout.js';
import notFoundPage from '../src/pages/_404.js';
import packagesIndex from '../src/pages/packages/index.js';
import packagePage from '../src/pages/packages/[slug].js';

const PAGES = {
  '/pages/index.tsx': homePage,
  '/pages/framework/index.tsx': frameworkPage,
  '/pages/ui/index.tsx': uiPage,
  '/pages/metrics.tsx': metricsPage,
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

const headerOf = async (path: string) => slice(await html(path), '<header class="site-header"', '</header>');

describe('header information architecture', () => {
  it('groups the site into Products, Packages, Docs and Resources, with GitHub and one call to action', async () => {
    expect(DOCS_LINKS.map((link) => link.key)).toEqual(['products', 'packages', 'docs', 'resources', 'github']);
    const header = await headerOf('/');
    for (const id of ['products-menu', 'packages-menu', 'resources-menu']) {
      expect(header).toMatch(new RegExp(`<button[^>]*class="nav-menu__toggle"[^>]*aria-expanded="false"[^>]*aria-controls="${id}"`));
      expect(header.match(new RegExp(`id="${id}"`, 'g'))?.length, id).toBe(1);
    }
    expect(header).toMatch(/<nav[^>]*class="site-nav"[^>]*aria-label="Main navigation"[^>]*data-aria-pt="Navegação principal"/);
    expect(header).toContain(`<a class="site-cta" href="${HEADER_CTA.href}"`);
    expect(HEADER_CTA.href).toBe('/docs/quickstart/');
    expect(header).toContain('Get started');
    expect(header).toContain('Começar');
  });

  it('reaches every product, resource and project link from the panels, in both languages', async () => {
    const header = await headerOf('/');
    for (const section of [...PRODUCT_SECTIONS, ...RESOURCE_SECTIONS]) {
      expect(header).toContain(section.title.en);
      expect(header).toContain(section.title.pt);
      for (const entry of section.items) {
        expect(header, entry.href).toContain(`href="${entry.href}"`);
        expect(header).toContain(entry.name.pt);
        for (const text of [entry.text.en, entry.text.pt]) {
          expect(text.length, text).toBeLessThanOrEqual(MENU_TEXT_MAX);
          expect(text, text).not.toMatch(/[—–]/);
        }
      }
    }
    for (const href of ['/framework/', '/pages/', '/ui/', '/docs/', '/examples/', '/benchmarks/', '/metrics/', '/docs/migration/']) {
      expect(PANEL_HREFS).toContain(href);
    }
  });

  it('lists each destination once across the Products and Resources panels', () => {
    const hrefs = [...PRODUCT_SECTIONS, ...RESOURCE_SECTIONS].flatMap((section) => section.items.map((entry) => entry.href));
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });

  it('colours each product column with its family and labels every panel group', async () => {
    const header = await headerOf('/');
    const products = slice(header, 'id="products-menu"', 'id="packages-menu"');
    for (const section of PRODUCT_SECTIONS) {
      expect(products).toMatch(
        new RegExp(`role="group" aria-labelledby="products-menu-${section.id}" data-section="${section.id}" data-family="${section.family}"`),
      );
      expect(products).toContain(`<a class="nav-menu__title" id="products-menu-${section.id}" href="${section.href}"`);
    }
    for (const section of RESOURCE_SECTIONS) expect(header).toContain(`aria-labelledby="resources-menu-${section.id}"`);
  });

  it('marks the section and the open page as current, once', async () => {
    expect(activeFromPath('/', false)).toBe('home');
    expect(activeFromPath('/framework/', false)).toBe('products');
    expect(activeFromPath('/pages/', false)).toBe('products');
    expect(activeFromPath('/packages/core/', false)).toBe('packages');
    expect(activeFromPath('/docs/security/', false)).toBe('docs');
    expect(activeFromPath('/examples/', false)).toBe('resources');
    expect(activeFromPath('/metrics/', false)).toBe('resources');

    const framework = await headerOf('/framework/');
    expect(framework).toMatch(/<button[^>]*aria-controls="products-menu"[^>]*data-current="true"/);
    expect(framework).toMatch(/<a class="nav-menu__item" href="\/framework\/" aria-current="page"/);
    expect(framework.match(/aria-current="page"/g)?.length).toBe(1);
    expect(framework.match(/data-current="true"/g)?.length).toBe(1);

    const metrics = await headerOf('/metrics/');
    expect(metrics).toMatch(/<button[^>]*aria-controls="resources-menu"[^>]*data-current="true"/);
    expect(metrics).toMatch(/<a class="nav-menu__item" href="\/metrics\/" aria-current="page"/);

    const home = await headerOf('/');
    expect(home).not.toContain('aria-current="page"');
    expect(home).not.toContain('data-current="true"');
  });

  it('keeps the UI sections first on the showcase header and the way back to the rest of the site', async () => {
    expect(SHOWCASE_LINKS.filter((link) => link.group === 'site').map((link) => link.key)).toEqual(['products', 'packages', 'resources']);
    const header = await headerOf('/ui/');
    expect(header).toContain('data-context="showcase"');
    for (const href of ['/ui/docs/getting-started/', '/ui/docs/buttons/', '/ui/docs/motion/', '/ui/docs/charts/', '/ui/docs/blocks/']) {
      expect(header).toContain(`href="${href}"`);
    }
    for (const id of ['products-menu', 'packages-menu', 'resources-menu']) expect(header).toContain(`aria-controls="${id}"`);
    // The UI row is fuller than the site one: GitHub lives in the Resources panel and there is no extra call to action.
    expect(header).not.toContain('class="site-cta"');
    expect(header).toContain(`href="${REPO_URL}"`);
  });

  it('opens the panels with one script and keeps every link reachable without it', async () => {
    const header = await headerOf('/');
    expect(header.match(/data-nav-menu=/g)?.length).toBe(3);
    expect(header.match(/querySelectorAll\('\.site-header \[data-nav-menu\]'\)/g)?.length).toBe(1);
    expect(header).not.toMatch(/class="nav-menu__panel"[^>]*hidden/);
    const { readFile } = await import('node:fs/promises');
    const css = await readFile(new URL('../src/styles/site-nav.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.nav-menu:not\(\[data-state\]\) \.nav-menu__panel \{\s*display: none;/);
    expect(css).toMatch(/\.nav-menu:not\(\[data-state\]\):focus-within \.nav-menu__panel/);
  });
});

describe('footer discovery', () => {
  it('links the site sections and the project pages outside the guides', async () => {
    const page = await html('/');
    const project = slice(page, '<nav class="site-footer__project"', '</nav>');
    for (const href of ['/examples/', '/docs/migration/', '/benchmarks/', '/metrics/', '/llms.txt']) {
      expect(project).toContain(`href="${href}"`);
    }
    expect(project).toContain('https://www.npmjs.com/org/tupik');
    expect(project).toContain('/releases');
    expect(project).toContain('Guia de migração');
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

describe('course link', () => {
  it('lists the free intro course in the Learn column of the Resources panel, in both languages', async () => {
    const learn = RESOURCE_SECTIONS.find((section) => section.id === 'learn');
    const course = learn?.items.find((entry) => entry.href === COURSE_URL);
    expect(COURSE_URL).toBe('https://cursos.carlosstenzel.com/introducao-tupik/');
    expect(course?.name).toEqual({ en: 'Course: Intro to Tupik', pt: 'Curso: Introdução ao Tupik' });
    expect(course?.text).toEqual({ en: 'Free introductory course', pt: 'Curso gratuito de introdução' });

    for (const path of ['/', '/framework/', '/ui/']) {
      const header = await headerOf(path);
      const panel = header.slice(header.indexOf('id="resources-menu"'));
      const column = slice(panel, 'data-section="learn"', '</ul>');
      expect(column, path).toContain(`<a class="nav-menu__item" href="${COURSE_URL}" rel="noopener">`);
      const link = column.slice(column.indexOf(`href="${COURSE_URL}"`));
      for (const text of ['Course: Intro to Tupik', 'Curso: Introdução ao Tupik', 'Free introductory course', 'Curso gratuito de introdução']) {
        expect(link, `${path} ${text}`).toContain(text);
      }
      expect(header.match(new RegExp(`href="${COURSE_URL}"`, 'g'))?.length, path).toBe(1);
    }
  });
});
