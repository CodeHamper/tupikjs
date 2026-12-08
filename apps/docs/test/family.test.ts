import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { PageAssets } from '@tupik/pages';
import { FAMILY_IDS, type FamilyId } from '../src/data/families.js';
import { familyOf } from '../src/lib/family.js';
import { createSite } from '../src/site.js';
import layout from '../src/pages/_layout.js';
import notFoundPage from '../src/pages/_404.js';
import homePage from '../src/pages/index.js';
import frameworkPage from '../src/pages/framework/index.js';
import pagesPage from '../src/pages/pages/index.js';
import uiPage from '../src/pages/ui/index.js';
import packagePage from '../src/pages/packages/[slug].js';

const PAGES = {
  '/pages/index.tsx': homePage,
  '/pages/framework/index.tsx': frameworkPage,
  '/pages/pages/index.tsx': pagesPage,
  '/pages/ui/index.tsx': uiPage,
  '/pages/packages/[slug].tsx': packagePage,
  '/pages/_layout.tsx': layout,
  '/pages/_404.tsx': notFoundPage,
} as const;

const NO_ASSETS: PageAssets = {};

async function get(path: string) {
  return createSite(PAGES, NO_ASSETS).fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
}

const css = (file: string) => readFileSync(new URL(`../src/styles/${file}`, import.meta.url), 'utf8');

describe('familyOf', () => {
  it.each<[string, FamilyId | undefined]>([
    ['/', 'home'],
    ['/framework/', 'framework'],
    ['/pages/', 'pages'],
    ['/ui/', 'ui'],
    ['/ui/docs/buttons/', 'ui'],
    ['/packages/core/', 'framework'],
    ['/packages/node/', 'framework'],
    ['/packages/ui-charts/', 'ui'],
    ['/packages/pages/', undefined],
    ['/packages/nao-existe/', undefined],
    ['/docs/security/', undefined],
  ])('maps %s to %s', (path, family) => {
    expect(familyOf(path)).toBe(family);
  });
});

describe('family identity on the pages', () => {
  it.each<[string, FamilyId]>([
    ['/', 'home'],
    ['/framework/', 'framework'],
    ['/pages/', 'pages'],
    ['/ui/', 'ui'],
    ['/packages/core/', 'framework'],
    ['/packages/ui-charts/', 'ui'],
  ])('%s renders data-family="%s" on <main> and on the header', async (path, family) => {
    const html = await (await get(path)).text();
    expect(html).toMatch(new RegExp(`<main[^>]*data-family="${family}"`));
    expect(html).toMatch(new RegExp(`<header class="site-header"[^>]*data-family="${family}"`));
  });

  it('gives every family its own hue in site-nav.css, which every layout loads', () => {
    const nav = css('site-nav.css');
    for (const id of FAMILY_IDS) {
      expect(nav).toMatch(new RegExp(`\\[data-family='${id}'\\] \\{ --family-h: \\d+; --family-c: 0\\.\\d+; \\}`));
    }
    expect(css('family.css')).not.toContain('--family-h:');
  });
});

describe('home hero scene', () => {
  it('renders the scene with the route, the 404 and the owner page inside the hero', async () => {
    const html = await (await get('/')).text();
    expect(html).toContain('data-hero-scene');
    expect(html).toContain("get('/notes/:id', { access: { owner } })");
    expect(html).toContain('hero-scene__status--denied');
    expect(html).toContain('hero-scene__status--granted');
  });

  it('falls back to the final frame under prefers-reduced-motion', () => {
    const scene = css('hero-scene.css');
    expect(scene).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{[^}]*animation:\s*none/);
  });
});
