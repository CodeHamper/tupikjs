import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { escapeHtml } from '@tupik/pages';
import { uiDocs } from '@site-data/ui';
import {
  catalogAnchor,
  catalogDocHref,
  catalogEntries,
  catalogMeta,
  uiCatalog,
  UI_CATALOG_PATH,
  type UiCatalogEntry,
} from '@site-data/ui/catalog';
import { pillars, showcasePanels } from '@site-data/ui/home';
import { uiManifest } from '@site-data/ui/manifest';
import { ogCards } from '@site-data/og';
import { SHOWCASE_LINKS, activeFromPath } from '@site-data/nav';
import { uiClasses } from '@site-data/ui/shared';
import { catalogVariants } from '@site-lib/ui-catalog';
import { uiLlmsTxt } from '@site-lib/ui-page-markdown';
import { createSite } from '../src/site.js';
import { staticPaths } from '../src/static/index.js';
import catalogPage from '../src/pages/ui/components/index.js';
import uiHomePage from '../src/pages/ui/index.js';
import uiDocPage from '../src/pages/ui/docs/[slug].js';
import { DRAW_SCRIPT } from '../src/components/ui-catalog/catalog-scripts.js';
import siteAssetPage from '../src/pages/assets/site/[...file].js';
import layout from '../src/pages/_layout.js';

const SITE_DIR = fileURLToPath(new URL('..', import.meta.url));

const PAGES = {
  '/pages/ui/components/index.tsx': catalogPage,
  '/pages/ui/index.tsx': uiHomePage,
  '/pages/ui/docs/[slug].tsx': uiDocPage,
  '/pages/assets/site/[...file].tsx': siteAssetPage,
  '/pages/_layout.tsx': layout,
} as const;

const app = createSite(PAGES, {});

async function get(path: string) {
  return app.fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
}

const LANGS = ['en', 'pt'] as const;
const components = new Map(uiManifest.components.map((component) => [component.id, component]));
const covered = new Set(catalogEntries.flatMap((entry) => entry.covers));

/** Every class token written in a `class="…"` attribute of some HTML. */
function classesOf(html: string): readonly string[] {
  return [...html.matchAll(/\bclass="([^"]*)"/g)].flatMap((match) => (match[1] ?? '').split(/\s+/).filter(Boolean));
}

/** The base selector of a component is present: its class on some element, or its attribute for `[data-x]` roots. */
function hasRoot(html: string, selector: string): boolean {
  if (selector.startsWith('.')) return classesOf(html).includes(selector.slice(1));
  const attribute = /^\[([\w-]+)/.exec(selector)?.[1];
  return attribute !== undefined && new RegExp(`\\s${attribute}[\\s=>]`).test(html);
}

/** The browser objects DRAW_SCRIPT uses, with every timer and idle callback run at once. */
function drawPage(hash = '') {
  const listeners = new Map<string, ((event: unknown) => void)[]>();
  const on = (scope: string) => (type: string, run: (event: unknown) => void) => void listeners.set(`${scope}:${type}`, [...(listeners.get(`${scope}:${type}`) ?? []), run]);
  const element = () => {
    const attrs = new Set<string>();
    return Object.assign(attrs, {
      setAttribute: (name: string) => void attrs.add(name),
      removeAttribute: (name: string) => void attrs.delete(name),
      toggleAttribute: (name: string, force: boolean) => void (force ? attrs.add(name) : attrs.delete(name)),
    });
  };
  const tiles = Array.from({ length: 5 }, element);
  const body = Object.assign(element(), { querySelectorAll: () => tiles });
  class IntersectionObserver {
    observe(): void {}
  }
  const now = (run: () => void): void => run();
  const window = { location: { hash }, scrollY: 0, IntersectionObserver, requestIdleCallback: now, requestAnimationFrame: now, addEventListener: on('window') };
  const document = { querySelector: () => body, addEventListener: on('document') };
  const globals = { window, document, IntersectionObserver, performance: { getEntriesByType: () => [] }, sessionStorage: {}, setTimeout: () => 0, clearTimeout: () => undefined };
  new Function(...Object.keys(globals), DRAW_SCRIPT)(...Object.values(globals));
  return { tiles, lazy: () => body.has('data-lazy'), fire: (name: string, event: unknown = {}) => listeners.get(name)?.forEach((run) => run(event)) };
}

describe('catalog data', () => {
  it('covers every component of the package manifest', () => {
    const missing = uiManifest.components.map((component) => component.id).filter((id) => !covered.has(id));
    expect(missing).toEqual([]);
  });

  it('covers the conversation components and the other new ones', () => {
    for (const id of ['chat', 'composer', 'tool-call', 'typing', 'citation', 'sources', 'diff', 'status', 'copy-button']) {
      expect(components.has(id), `${id} is in the manifest`).toBe(true);
      expect(covered.has(id), `${id} is in the catalog`).toBe(true);
    }
  });

  it('covers the application components, each one linked to its own docs', () => {
    const pages: Readonly<Record<string, string>> = {
      'date-field': '/ui/docs/date-field/#overview',
      command: '/ui/docs/command-palette/#overview',
      sheet: '/ui/docs/menus-modals/#sheet',
      tree: '/ui/docs/tree/#overview',
      resizable: '/ui/docs/resizable/#overview',
      carousel: '/ui/docs/carousel/#overview',
      loading: '/ui/docs/loading/#overview',
      'loading-bar': '/ui/docs/loading/#bar',
    };
    for (const [id, href] of Object.entries(pages)) {
      expect(components.has(id), `${id} is in the manifest`).toBe(true);
      const entry = catalogEntries.find((candidate) => candidate.covers[0] === id);
      expect(entry && catalogDocHref(entry), id).toBe(href);
    }
  });

  it('only names components that exist in the manifest', () => {
    for (const entry of catalogEntries) {
      expect(entry.covers.length, entry.id).toBeGreaterThan(0);
      for (const id of entry.covers) expect(components.has(id), `${entry.id} covers ${id}`).toBe(true);
    }
  });

  it('has the eight categories, each with entries, and unique entry ids', () => {
    expect(uiCatalog.map((category) => category.id)).toEqual(['actions', 'forms', 'data', 'feedback', 'navigation', 'layout', 'chat', 'effects']);
    for (const category of uiCatalog) {
      expect(category.entries.length, category.id).toBeGreaterThan(0);
      expect(category.title.en, category.id).not.toBe('');
      expect(category.title.pt, category.id).not.toBe('');
    }
    const ids = catalogEntries.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z][a-z0-9-]*$/);
  });

  it('puts the conversation components in their own category', () => {
    const chat = uiCatalog.find((category) => category.id === 'chat');
    const ids = new Set(chat?.entries.flatMap((entry) => entry.covers));
    for (const id of ['chat', 'composer', 'tool-call', 'typing', 'citation', 'sources']) expect(ids.has(id), id).toBe(true);
  });

  it('links every documented component page, and every section anchor exists', () => {
    const linked = new Set<string>();
    for (const entry of catalogEntries) {
      const href = catalogDocHref(entry);
      expect(href, entry.id).toBeDefined();
      const [, slug, hash] = /^\/ui\/docs\/([\w-]+)\/(?:#([\w-]+))?$/.exec(href ?? '') ?? [];
      const doc = uiDocs.find((page) => page.slug === slug);
      expect(doc, `${entry.id} -> ${href}`).toBeDefined();
      if (hash !== undefined) expect(doc?.sections.some((section) => section.id === hash), `${entry.id} -> ${href}`).toBe(true);
      if (slug !== undefined) linked.add(slug);
    }
    const documented = new Set(uiManifest.components.map((component) => component.doc.slug));
    expect([...documented].filter((slug) => !linked.has(slug))).toEqual([]);
  });

  it('writes name and text in both languages, without dashes', () => {
    for (const entry of catalogEntries) {
      for (const text of [entry.name, entry.text]) {
        expect(text.en.trim(), entry.id).not.toBe('');
        expect(text.pt.trim(), entry.id).not.toBe('');
        expect(`${text.en}${text.pt}`, entry.id).not.toMatch(/[—–]/);
      }
    }
  });
});

describe('catalog examples for danger text actions, chip states and period navigation', () => {
  const entry = (id: string): UiCatalogEntry | undefined => catalogEntries.find((candidate) => candidate.id === id);

  it('shows the masked fields with the mask script badge in both languages', () => {
    const masked = entry('field-mask');
    expect(masked?.script).toBe('@tupik/ui/js/mask');
    for (const lang of LANGS) {
      const html = masked?.html(lang) ?? '';
      expect(html).toContain('data-mask="cpf"');
      expect(html).toContain('data-mask="phone"');
      expect(html).toContain('data-mask="money"');
      expect(html).toContain('class="input-addon">R$</span>');
      expect(html).toContain('inputmode="numeric"');
      expect(html).toContain('maxlength="20"');
    }
    expect(masked?.html('en')).toContain('formatted text');
    expect(masked?.html('pt')).toContain('texto formatado');
  });

  it('shows the danger text action in both languages', () => {
    const button = entry('button');
    expect(button?.html('en')).toContain('class="btn btn-link btn-danger"');
    expect(button?.html('en')).toContain('Delete draft');
    expect(button?.html('pt')).toContain('class="btn btn-link btn-danger"');
    expect(button?.html('pt')).toContain('Excluir rascunho');
  });

  it('shows disabled and removable chips in both languages', () => {
    const chip = entry('chip');
    for (const lang of LANGS) {
      const html = chip?.html(lang) ?? '';
      expect(html).toMatch(/<button[^>]*class="chip"[^>]*\bdisabled\b/);
      expect(html).toMatch(/<button[^>]*class="chip"[^>]*aria-disabled="true"/);
      expect(html).toContain('class="chip-remove"');
      expect(html).toContain('data-dismissible');
      expect(html).toContain('data-dismissible aria-disabled="true"');
    }
    expect(chip?.html('en')).toContain('Archived');
    expect(chip?.html('en')).toContain('Remove Remote');
    expect(chip?.html('en')).toContain('On site');
    expect(chip?.html('pt')).toContain('Arquivado');
    expect(chip?.html('pt')).toContain('Remover Remoto');
    expect(chip?.html('pt')).toContain('Presencial');
  });

  it('shows the period navigation with live label and named arrows in both languages', () => {
    const period = entry('period-nav');
    expect(period?.covers).toContain('period-nav');
    for (const lang of LANGS) {
      const html = period?.html(lang) ?? '';
      expect(html).toContain('class="period-nav"');
      expect(html).toContain('class="period-nav-label" aria-live="polite"');
      expect(html.match(/<button\b/g)?.length).toBe(2);
    }
    const en = period?.html('en') ?? '';
    expect(en).toContain('Previous period');
    expect(en).toContain('Next period');
    expect(en).toContain('March 2026');
    const pt = period?.html('pt') ?? '';
    expect(pt).toContain('Período anterior');
    expect(pt).toContain('Próximo período');
    expect(pt).toContain('Março de 2026');
  });

  it('shows the bottom tab bar as navigation, with a current screen and a label in every item, in both languages', () => {
    const bar = entry('tab-bar');
    expect(bar?.covers).toContain('tab-bar');
    for (const [lang, name, home] of [['en', 'Main shortcuts', 'Home'], ['pt', 'Atalhos principais', 'Início']] as const) {
      const html = bar?.html(lang) ?? '';
      expect(html).toContain(`<nav class="tab-bar" aria-label="${name}">`);
      expect(html).toContain(`<span class="tab-bar-label">${home}</span>`);
      expect(html.match(/aria-current="page"/g)?.length).toBe(1);
      expect(html.match(/class="tab-bar-item"/g)?.length).toBe(html.match(/class="tab-bar-label"/g)?.length);
      expect(html).not.toContain('role="tab');
    }
  });
});

describe('catalog examples', () => {
  const each = (check: (entry: UiCatalogEntry, html: string, lang: (typeof LANGS)[number]) => void): void => {
    for (const entry of catalogEntries) for (const lang of LANGS) check(entry, entry.html(lang), lang);
  };

  it('shows the root of every component an entry covers', () => {
    each((entry, html, lang) => {
      for (const id of entry.covers) {
        const selector = components.get(id)?.selector ?? '';
        expect(hasRoot(html, selector), `${entry.id} (${lang}) shows ${selector}`).toBe(true);
      }
    });
  });

  it('uses only classes of the package', () => {
    // The site installs the published package; the manifest is the copy of the workspace one, so it knows the new classes.
    const valid = new Set([...uiClasses, ...uiManifest.components.flatMap((component) => component.classes.map((entry) => entry.name))]);
    const unknown = new Set<string>();
    each((entry, html) => {
      for (const name of classesOf(html)) if (!valid.has(name)) unknown.add(`${entry.id}: ${name}`);
    });
    expect([...unknown]).toEqual([]);
  });

  it('has no fixed color, no dead link and no link to another site', () => {
    each((entry, html, lang) => {
      const where = `${entry.id} (${lang})`;
      expect(html, where).not.toMatch(/href="#"/);
      expect(html, where).not.toMatch(/style="[^"]*(#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\()/i);
      expect(html, where).not.toMatch(/[—–]/);
      for (const match of html.matchAll(/\bhref="(https?:[^"]*)"/g)) expect(match[1], where).toMatch(/^https:\/\/tupik\.org\//);
      for (const match of html.matchAll(/\bhref="#([^"]+)"/g)) {
        const target = match[1] ?? '';
        expect(target === catalogAnchor(entry) || html.includes(`id="${target}"`), `${where} links #${target}`).toBe(true);
      }
    });
  });

  it('gives every button a type or a form to submit', () => {
    each((entry, html, lang) => {
      for (const match of html.matchAll(/<button\b([^>]*)>/g)) {
        if (/\btype="/.test(match[1] ?? '')) continue;
        expect(html, `${entry.id} (${lang}): <button${match[1] ?? ''}>`).toContain('<form');
      }
    });
  });

  it('differs between the languages whenever it has text, and keeps ids unique on the page', () => {
    const seen = new Map<string, string>();
    for (const entry of catalogEntries) {
      const variants = catalogVariants(entry);
      expect(variants.length, entry.id).toBeGreaterThan(0);
      if (variants.length === 2) expect(variants.map((variant) => variant.lang)).toEqual(['en', 'pt-BR']);
      for (const variant of variants) {
        for (const match of variant.html.matchAll(/\bid="([^"]+)"/g)) {
          const id = match[1] ?? '';
          expect(seen.get(id), `id ${id} in ${entry.id}`).toBeUndefined();
          seen.set(id, entry.id);
        }
      }
    }
  });

  it('points the Portuguese copy at its own elements', () => {
    for (const entry of catalogEntries) {
      const pt = catalogVariants(entry).find((variant) => variant.lang === 'pt-BR')?.html;
      if (pt === undefined) continue;
      const ids = new Set([...pt.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
      for (const match of pt.matchAll(/\b(for|aria-controls|aria-labelledby|aria-describedby|data-open|popovertarget|data-count-for|data-file-list)="([^"]+)"/g)) {
        for (const id of (match[2] ?? '').split(/\s+/)) expect(ids.has(id), `${entry.id}: ${match[1]}="${id}"`).toBe(true);
      }
      for (const match of pt.matchAll(/\bdata-copy="#([^"]+)"/g)) expect(ids.has(match[1]), `${entry.id}: data-copy #${match[1]}`).toBe(true);
    }
  });
});

describe('/ui/components/', () => {
  it('renders the page with its title, canonical and both languages', async () => {
    const res = await get(UI_CATALOG_PATH);
    expect(res.status).toBe(200);
    const html = await res.text();
    expect(html).toContain(`<title>${escapeHtml(catalogMeta.title.en)}</title>`);
    expect(html).toContain('rel="canonical" href="https://tupik.org/ui/components/"');
    expect(html).toContain(`data-title-pt="${escapeHtml(catalogMeta.title.pt)}"`);
    expect(html).toContain(catalogMeta.heading.en);
    expect(html).toContain(catalogMeta.heading.pt);
    expect(html).toContain('<header class="site-header" data-context="showcase"');
    expect(html).toContain('/assets/site/ui-catalog.css');
    expect(html).toContain('/ui/assets/ui.js');
    expect(html.match(/<h1\b/g)?.length).toBe(1);
  });

  it('redirects the path without a trailing slash', async () => {
    const res = await get('/ui/components');
    expect(res.status).toBe(308);
    expect(res.headers.get('location')).toBe(UI_CATALOG_PATH);
  });

  it('shows every category with its title in both languages and a link in the index', async () => {
    const html = await (await get(UI_CATALOG_PATH)).text();
    for (const category of uiCatalog) {
      expect(html, category.id).toContain(`id="${category.id}" data-catalog-category="${category.id}"`);
      expect(html, category.id).toContain(`href="#${category.id}" data-catalog-link="${category.id}"`);
      expect(html, category.id).toContain(`<span lang="en">${escapeHtml(category.title.en)}</span>`);
      expect(html, category.id).toContain(`<span lang="pt-BR">${escapeHtml(category.title.pt)}</span>`);
    }
    expect(html.match(/data-catalog-category=/g)?.length).toBe(uiCatalog.length);
  });

  it('renders one tile per entry: anchor, names, live example in both languages and the docs link', async () => {
    const html = await (await get(UI_CATALOG_PATH)).text();
    expect(html.match(/data-catalog-entry=/g)?.length).toBe(catalogEntries.length);
    for (const entry of catalogEntries) {
      const start = html.indexOf(`id="${catalogAnchor(entry)}" data-catalog-entry="${entry.id}"`);
      expect(start, entry.id).toBeGreaterThanOrEqual(0);
      const next = html.indexOf('data-catalog-entry="', start + 40);
      const tile = html.slice(start, next === -1 ? undefined : next);
      expect(tile, entry.id).toContain(`data-covers="${entry.covers.join(' ')}"`);
      expect(tile, entry.id).toContain(`<span lang="en">${escapeHtml(entry.name.en)}</span>`);
      expect(tile, entry.id).toContain(`<span lang="pt-BR">${escapeHtml(entry.name.pt)}</span>`);
      expect(tile, entry.id).toContain(`href="${catalogDocHref(entry) ?? ''}"`);
      expect(tile, entry.id).toMatch(/class="ui-cat-stage[^"]*"/);
      for (const variant of catalogVariants(entry)) {
        expect(tile, `${entry.id} ${variant.lang ?? ''}`).toContain(variant.html);
        if (variant.lang !== undefined) expect(tile, entry.id).toMatch(new RegExp(`class="ui-cat-stage[^"]*" lang="${variant.lang}"`));
      }
      for (const id of entry.covers) {
        const selector = components.get(id)?.selector ?? '';
        expect(hasRoot(tile, selector), `${entry.id} renders ${selector}`).toBe(true);
      }
    }
  });

  it('skips the tiles far from the window, by script only, and never one near it', async () => {
    const html = await (await get(UI_CATALOG_PATH)).text();
    // The attribute is not in the HTML: without the script everything is drawn at once and no anchor moves.
    expect(html).not.toMatch(/<div[^>]*\sdata-lazy/);
    // The script comes before the first category, or the browser would lay it out first.
    const script = html.indexOf(DRAW_SCRIPT);
    expect(script).toBeGreaterThan(html.indexOf('data-catalog-body'));
    expect(script).toBeLessThan(html.indexOf('data-catalog-category='));
    const css = readFileSync(resolve(SITE_DIR, 'src/styles/ui-catalog.css'), 'utf8');
    const deferred = [...css.matchAll(/([^{}]*)\{[^{}]*content-visibility: auto;[^{}]*\}/g)].map((match) => match[1]?.trim());
    expect(deferred).toHaveLength(1);
    // A skipped tile clips its menus and tooltips, so the ones near the window (`data-near`) are out.
    expect(deferred[0]).toMatch(/\.ui-cat-body\[data-lazy\] \.ui-cat-tile:not\(\[data-near\], \[data-drawn\]\)$/);
  });

  it('keeps skipping after the load, and stops for an anchor, the filter and printing', () => {
    const page = drawPage();
    expect(page.lazy()).toBe(true);
    page.fire('window:load');
    expect(page.lazy()).toBe(true);
    expect(page.tiles.every((tile) => !tile.has('data-drawn'))).toBe(true);

    page.fire('window:click', { target: { closest: () => ({}) } });
    expect(page.lazy()).toBe(false);
    page.fire('document:scrollend');
    expect(page.lazy()).toBe(true);
    page.fire('window:click', { target: { closest: () => null } });
    expect(page.lazy()).toBe(true);

    const type = (value: string) => page.fire('document:input', { target: { hasAttribute: () => true, value } });
    type('table');
    expect(page.lazy()).toBe(false);
    page.fire('window:beforeprint');
    type('');
    expect(page.lazy()).toBe(false);
    page.fire('window:afterprint');
    expect(page.lazy()).toBe(true);
  });

  it('draws everything for an address with an anchor, then starts to skip', () => {
    const page = drawPage('#c-modal');
    expect(page.lazy()).toBe(false);
    page.fire('window:load');
    expect(page.lazy()).toBe(true);
  });

  it('shows the structure of each group of components', async () => {
    const html = await (await get(UI_CATALOG_PATH)).text();
    const structures: Readonly<Record<string, readonly string[]>> = {
      actions: ['class="btn btn-primary"', 'class="btn-group"', 'data-copy-text=', 'class="close"'],
      forms: ['class="field"', 'class="input"', 'aria-invalid="true"', 'data-otp', 'data-tag-input', 'data-dropzone', 'role="combobox"', 'data-combobox-filter', 'data-date-field', 'data-disabled-days=', 'data-mask="cpf"', 'data-mask="money"'],
      data: ['class="card', 'class="table', 'data-sort', 'class="skeleton', 'class="diff"', 'data-diff="add"', 'class="code-block', 'data-carousel', 'data-carousel-step="1"'],
      feedback: ['class="alert alert-', 'data-status="success"', 'class="toast', 'data-tooltip=', '<dialog', 'data-open=', 'class="dropdown', 'class="modal sheet"', 'class="modal drawer drawer-start"', 'data-command', 'class="loading loading-overlay"', 'class="loading-bar loading-bar-local"'],
      navigation: ['role="tablist"', 'role="tabpanel"', 'class="breadcrumb"', 'class="pagination"', 'class="period-nav"', 'class="tab-bar"', 'class="steps', 'data-menu-button', 'data-tree', 'data-expanded="false"'],
      layout: ['class="app-shell"', 'class="sidebar"', 'class="topbar"', 'class="grid-auto', 'class="with-sidebar', 'data-resizable', 'data-orientation="vertical"'],
      chat: ['class="chat', 'data-role="user"', 'data-role="assistant"', 'data-composer', 'class="tool-call"', 'class="typing"', 'class="citation"', 'class="sources"'],
      effects: ['border-beam', 'border-gradient', 'surface-glass', 'text-shimmer', 'divider-label'],
    };
    for (const category of uiCatalog) {
      const start = html.indexOf(`data-catalog-category="${category.id}"`);
      const next = html.indexOf('data-catalog-category="', start + 30);
      const section = html.slice(start, next === -1 ? undefined : next);
      const expected = structures[category.id] ?? [];
      expect(expected.length, category.id).toBeGreaterThan(0);
      for (const piece of expected) expect(section, `${category.id}: ${piece}`).toContain(piece);
    }
  });

  it('has the page controls: breadcrumb, theme, brand, filter and the links to the docs', async () => {
    const html = await (await get(UI_CATALOG_PATH)).text();
    expect(html).toContain('<a href="/ui/">Tupik UI</a>');
    expect(html).toContain('data-theme-toggle');
    expect(html.match(/data-brand-set="/g)?.length).toBe(6);
    expect(html).toContain('data-catalog-filter');
    expect(html).toContain('>mask.js</span>');
    expect(html).toContain('Filter components');
    expect(html).toContain('Filtrar componentes');
    expect(html).toContain('href="/ui/docs/getting-started/"');
    expect(html).toContain('href="/ui/manifest.json"');
    expect(html).toContain(`<strong>${uiManifest.components.length}</strong>`);
    expect(html).toContain(`<strong>${catalogEntries.length}</strong>`);
  });

  it('marks Components as the current section of the header', async () => {
    const html = await (await get(UI_CATALOG_PATH)).text();
    expect(html).toContain('<a href="/ui/components/" aria-current="page">');
    expect(activeFromPath('/ui/components/', true)).toBe('components');
    expect(activeFromPath('/ui/docs/buttons/', true)).toBe('components');
    expect(SHOWCASE_LINKS.find((link) => link.key === 'components')?.href).toBe(UI_CATALOG_PATH);
  });

  it('serves its stylesheet', async () => {
    const res = await get('/assets/site/ui-catalog.css');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/css');
  });
});

describe('catalog discovery', () => {
  it('is linked from the UI home: hero, showcase, bento and header', async () => {
    const html = await (await get('/ui/')).text();
    expect(html.match(/href="\/ui\/components\/"/g)?.length).toBeGreaterThanOrEqual(4);
    expect(html).toContain('Browse components');
    expect(html).toContain('Ver componentes');
    expect(html).toContain(`Open the catalog: ${catalogEntries.length} live examples`);
    expect(html).toContain(`Abrir o catálogo: ${catalogEntries.length} exemplos ao vivo`);
  });

  it('shows live components on the UI home, each linked to its catalog item', async () => {
    const html = await (await get('/ui/')).text();
    expect(html).toContain('id="components"');
    expect(html).toContain('Real components, not screenshots.');
    expect(html).toContain('Componentes de verdade, não capturas de tela.');
    expect(html.match(/data-showcase-entry=/g)?.length).toBe(showcasePanels.length);
    for (const panel of showcasePanels) {
      const entry = catalogEntries.find((candidate) => candidate.id === panel.entry);
      expect(entry, panel.entry).toBeDefined();
      if (entry === undefined) continue;
      expect(html, panel.entry).toContain(`data-showcase-entry="${entry.id}"`);
      expect(html, panel.entry).toContain(`href="/ui/components/#${catalogAnchor(entry)}"`);
      for (const variant of catalogVariants(entry)) expect(html, panel.entry).toContain(variant.html);
    }
    // The new conversation components are part of the showcase.
    for (const piece of ['class="tool-call"', 'data-composer', 'data-state="error"', 'role="tablist"']) expect(html).toContain(piece);
  });

  it('states the six pillars on the UI home in both languages, with the theme pair', async () => {
    const html = await (await get('/ui/')).text();
    expect(pillars.map((pillar) => pillar.id)).toEqual(['tokens', 'themes', 'accessibility', 'zero-dependency', 'progressive', 'contract']);
    for (const pillar of pillars) {
      expect(html, pillar.id).toContain(`data-pillar="${pillar.id}"`);
      expect(html, pillar.id).toContain(escapeHtml(pillar.title.en));
      expect(html, pillar.id).toContain(escapeHtml(pillar.title.pt));
      expect(html, pillar.id).toContain(`href="${pillar.href}"`);
      const [, slug, hash] = /^\/ui\/docs\/([\w-]+)\/#([\w-]+)$/.exec(pillar.href) ?? [];
      expect(uiDocs.find((page) => page.slug === slug)?.sections.some((section) => section.id === hash), pillar.href).toBe(true);
    }
    expect(html).toMatch(/class="demo-stage ui-home-pair-pane" data-theme="light"/);
    expect(html).toMatch(/class="demo-stage ui-home-pair-pane" data-theme="dark"/);
    expect(html).toContain('The same HTML in both themes.');
    expect(html).toContain('O mesmo HTML nos dois temas.');
  });

  it('keeps the sections the home already had', async () => {
    const html = await (await get('/ui/')).text();
    for (const hook of ['ui-home-stage', 'landing-facts', 'data-benefit="components"', 'ui-home-brands', 'ui-home-agents', 'ui-home-gallery', 'cta-band']) {
      expect(html, hook).toContain(hook);
    }
    expect(html.match(/data-brand-set="/g)?.length).toBe(6);
    expect(html.match(/<h1\b/g)?.length).toBe(1);
  });

  it('is linked from the component docs: breadcrumb and sidebar', async () => {
    const html = await (await get('/ui/docs/buttons/')).text();
    expect(html).toContain('<li><a href="/ui/components/"><span lang="en">Components</span><span lang="pt-BR">Componentes</span></a></li>');
    expect(html).toContain('<a class="sidebar-link" href="/ui/components/">');
    expect(html).toContain('Visual catalog');
    expect(html).toContain('Catálogo visual');
    // A page outside the Components group keeps its breadcrumb as text.
    const start = await (await get('/ui/docs/getting-started/')).text();
    const trail = start.slice(start.indexOf('<ol class="breadcrumb">'), start.indexOf('</ol>', start.indexOf('<ol class="breadcrumb">')));
    expect(trail).toContain('Tupik UI');
    expect(trail).not.toContain('href="/ui/components/"');
    // The first guide points at the catalog from its next steps.
    expect(start).toContain('<a href="/ui/components/">Component catalog</a>');
    expect(start).toContain('<a href="/ui/components/">Catálogo de componentes</a>');
  });

  it('is a static path with a share image, listed in the UI llms.txt', () => {
    expect(staticPaths()).toContain(UI_CATALOG_PATH);
    expect(ogCards.some((card) => card.path === UI_CATALOG_PATH)).toBe(true);
    expect(uiLlmsTxt()).toContain('https://tupik.org/ui/components/');
  });

  it('is written by the static build and listed in the sitemap', () => {
    const page = readFileSync(resolve(SITE_DIR, 'dist/client/ui/components/index.html'), 'utf8');
    expect(page).toContain(catalogMeta.heading.en);
    expect(page.match(/data-catalog-entry=/g)?.length).toBe(catalogEntries.length);
    expect(readFileSync(resolve(SITE_DIR, 'dist/client/sitemap.xml'), 'utf8')).toContain('<loc>https://tupik.org/ui/components/</loc>');
    expect(readFileSync(resolve(SITE_DIR, 'dist/client/ui/llms.txt'), 'utf8')).toContain('https://tupik.org/ui/components/');
  });

  it('leaves the copy buttons of the package to ui.js', () => {
    // site.js answers [data-copy] of the site code blocks; a package button (a selector or data-copy-text) is not its own.
    const script = readFileSync(resolve(SITE_DIR, 'public/ui/site.js'), 'utf8');
    expect(script).toContain("btn.getAttribute('data-copy') || btn.hasAttribute('data-copy-text')");
  });
});
