import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { uiDocs } from '@site-data/ui';
import { ASSET_BODIES } from '@site-lib/ui-assets';
import { createSite } from '../src/site.js';
import layout from '../src/pages/_layout.js';
import uiDocPage from '../src/pages/ui/docs/[slug].js';
// @ts-expect-error plain JavaScript of the UI package tests, without types
import * as untyped from '../../../packages/ui/test/contrast-math.mjs';
// @ts-expect-error plain JavaScript of the UI package build, without types
import { buildUi } from '../../../packages/ui/scripts/build.mjs';

type Env = Map<string, string>;
/** The contrast helpers of packages/ui/test, typed for what is used here. */
const math = untyped as {
  themeEnv(css: string, theme: string): Env;
  resolveColor(value: string, env: Env): unknown;
  contrastRatio(fg: unknown, bg: unknown): number;
};

const SITE_DIR = fileURLToPath(new URL('..', import.meta.url));
const style = (name: string): string => readFileSync(resolve(SITE_DIR, 'src/styles', name), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const asset = (name: string): string => String(ASSET_BODIES[name]?.body);

const THEMES = ['dark', 'light'] as const;
type Theme = (typeof THEMES)[number];
/** The tokens of the installed package, and those of the package in this repository: the next ones the site will load. */
const TOKENS = { installed: asset('tokens.css'), next: ((await buildUi()) as { tokens: string }).tokens } as const;
const SOURCES = ['installed', 'next'] as const;
const BRANDS = [...TOKENS.installed.matchAll(/\[data-brand="(\w+)"\] \{ --tk-brand-h: ([\d.]+); --tk-brand-c: ([\d.]+); \}/g)].map((match) => ({
  id: match[1] ?? '',
  h: match[2] ?? '',
  c: match[3] ?? '',
}));

/** Declarations of the rule with exactly this selector list. */
function rule(css: string, selector: string): Map<string, string> {
  const body = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find((match) => match[1]?.trim() === selector)?.[2];
  if (body === undefined) throw new Error(`No rule for ${selector}`);
  return new Map(
    body.split(';').flatMap((line) => {
      const colon = line.indexOf(':');
      return colon === -1 ? [] : [[line.slice(0, colon).trim(), line.slice(colon + 1).trim()] as const];
    }),
  );
}

function pageEnv(theme: Theme, brand: (typeof BRANDS)[number], source: (typeof SOURCES)[number]): Env {
  const env = math.themeEnv(TOKENS[source], theme);
  env.set('--tk-brand-h', brand.h);
  env.set('--tk-brand-c', brand.c);
  env.set('--on-brand-800', rule(style('shell.css'), ':root').get('--on-brand-800') ?? '');
  return env;
}

const ratio = (fg: string, fgEnv: Env, bg: string, bgEnv: Env): number => math.contrastRatio(math.resolveColor(fg, fgEnv), math.resolveColor(bg, bgEnv));

describe('demo stage', () => {
  const css = style('ui-site.css');
  const stage = rule(css, '.demo-stage');
  const lightTokens = rule(css, ".demo-stage[data-theme='light'],\n.demo-stage[data-theme='light'] [data-brand]");

  it.each(THEMES.flatMap((page) => THEMES.map((own) => [page, own] as const)))('has readable text with the page in %s and the stage in %s', (page, own) => {
    expect(BRANDS.length).toBe(6);
    for (const source of SOURCES) for (const brand of BRANDS) {
      const stageEnv = pageEnv(own, brand, source);
      if (own === 'light') for (const [name, value] of lightTokens) stageEnv.set(name, value);
      // Without a color of its own, the stage inherits the one already computed on <body>, with the theme of the page.
      const color = stage.get('color');
      const value = ratio(color ?? 'var(--tk-fg)', color === undefined ? pageEnv(page, brand, source) : stageEnv, 'var(--tk-canvas)', stageEnv);
      expect(value, `${source} ${brand.id}: ${value.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('gives a text color to every nested theme, on every page of the docs', async () => {
    const app = createSite({ '/pages/ui/docs/[slug].tsx': uiDocPage, '/pages/_layout.tsx': layout }, {});
    const served = asset('ui.css');
    const declaresColor = (name: string): boolean => new RegExp(`\\.${name}\\s*\\{(?:[^{}]*[;\\s])?color:`).test(served);
    expect(declaresColor('text-fg')).toBe(true);
    expect(declaresColor('p-6')).toBe(false);
    let nested = 0;
    const missing: string[] = [];
    for (const doc of uiDocs) {
      const html = await (await app.fetch(new Request(`http://localhost/ui/docs/${doc.slug}/`, { headers: { accept: 'text/html' } }))).text();
      for (const [tag] of html.matchAll(/<(?!html\b)[a-z][^>]*\sdata-theme="[^>]*>/g)) {
        const classes = (/\sclass="([^"]*)"/.exec(tag)?.[1] ?? '').split(/\s+/);
        if (classes.includes('demo-stage')) continue;
        nested += 1;
        if (!classes.some(declaresColor)) missing.push(`${doc.slug}: ${tag}`);
      }
    }
    expect(nested).toBeGreaterThan(0);
    expect(missing).toEqual([]);
  });

  it('keeps the colors of the page family out of the stage', () => {
    // They follow the theme of the page, so they are not readable on a stage of the other theme.
    for (const [, selector = ''] of style('family.css').matchAll(/([^{}]+)\{[^{}]*\}/g)) {
      for (const part of selector.split(/,(?![^(]*\))/)) {
        if (/\.(badge-brand|eyebrow|text-highlight|btn-link)\b|\ba:not/.test(part)) expect(part.trim()).toContain('.demo-stage *');
      }
    }
  });
});

describe('site header', () => {
  it.each(THEMES)('marks the current language with readable text in every brand, %s theme', (theme) => {
    const pressed = rule(style('shell.css'), ".lang-switch__btn[aria-pressed='true']");
    for (const source of SOURCES) for (const brand of BRANDS) {
      const env = pageEnv(theme, brand, source);
      const value = ratio(pressed.get('color') ?? '', env, pressed.get('background') ?? '', env);
      expect(value, `${source} ${brand.id}: ${value.toFixed(2)}:1`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(THEMES)('has a readable skip link, %s theme', (theme) => {
    const link = rule(style('shell.css'), '.skip-link');
    for (const source of SOURCES) for (const brand of BRANDS) {
      const env = pageEnv(theme, brand, source);
      expect(ratio(link.get('color') ?? '', env, link.get('background') ?? '', env), brand.id).toBeGreaterThanOrEqual(4.5);
    }
  });
});
