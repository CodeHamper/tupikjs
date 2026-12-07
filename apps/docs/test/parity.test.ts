import { execSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { collectPrerenderPaths } from '@tupik/pages';
import { describe, expect, it } from 'vitest';
import { ogCards, ogImagePath } from '@site-data/og';
import { createSite } from '../src/site.js';

// Same key shape as `import.meta.glob('./pages/**/*.tsx', { eager: true })` in src/app.ts.
const PAGES = import.meta.glob('../src/pages/**/*.tsx', { eager: true });
const app = createSite(PAGES, {});

const SITE_DIR = resolve(import.meta.dirname, '..');
const SITEMAP = resolve(SITE_DIR, 'dist/client/sitemap.xml');
const ORIGIN = 'https://tupik.org';
const CARD_PATHS = new Set(ogCards.map((card) => card.path));

/** Every path the static build writes (prerendered pages plus the `staticPaths` files). */
const ALL_PATHS = await collectPrerenderPaths();
const PAGES_ONLY = ALL_PATHS.filter((path) => !/\.[^/]+$/.test(path));

const TYPES: Readonly<Record<string, string>> = {
  '.png': 'image/png',
  '.md': 'text/markdown',
  '.txt': 'text/plain',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
};

function isFile(path: string): boolean {
  return /\.[^/]+$/.test(path);
}

async function get(path: string) {
  return app.fetch(new Request(`http://localhost${path}`, { headers: { accept: isFile(path) ? '*/*' : 'text/html' } }));
}

function ensureBuild(): string {
  if (!existsSync(SITEMAP)) execSync('pnpm --filter @tupik/docs build', { cwd: resolve(SITE_DIR, '../..'), stdio: 'pipe' });
  return readFileSync(SITEMAP, 'utf8');
}

describe('parity with the generated site', () => {
  it('serves every generated page and file', async () => {
    expect(ALL_PATHS.length).toBeGreaterThan(0);
    for (const path of ALL_PATHS) {
      const res = await get(path);
      expect(res.status, path).toBe(200);
      const type = TYPES[path.slice(path.lastIndexOf('.'))];
      if (type !== undefined) expect(res.headers.get('content-type'), path).toContain(type);
      else expect(res.headers.get('content-type'), path).toContain('text/html');
    }
  }, 180_000);

  it('redirects /ui/docs to the first guide', async () => {
    const res = await get('/ui/docs');
    expect(res.status).toBe(308);
    expect(res.headers.get('location')).toBe('/ui/docs/getting-started/');
  });

  it('copies the public directory into the build', () => {
    ensureBuild();
    for (const file of ['ui/site.js', 'fonts/archivo-latin.woff2', 'fonts/ibm-plex-mono-latin.woff2', 'mascot-tupi.svg', 'llms.txt']) {
      expect(existsSync(resolve(SITE_DIR, 'dist/client', file)), file).toBe(true);
    }
  });

  it('lists the same pages in the sitemap', () => {
    const xml = ensureBuild();
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]!.replace(ORIGIN, ''));
    expect(locs.length).toBeGreaterThan(0);
    expect(locs).toEqual(expect.arrayContaining(['/', '/framework/', '/ui/', '/docs/', '/docs/router/']));
    for (const loc of locs) expect(PAGES_ONLY, loc).toContain(loc);
  }, 180_000);

  it('has no internal link to a missing route and a share image for every page', async () => {
    const titles = new Map<string, string>();
    const links = new Map<string, string>();
    for (const path of PAGES_ONLY) {
      const res = await get(path);
      expect(res.status, path).toBe(200);
      const html = await res.text();
      const title = /<title>([^<]*)<\/title>/.exec(html)?.[1];
      if (title !== undefined) titles.set(path, title);
      const image = /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1];
      if (image === undefined) {
        // Pages without their own share card (the UI examples) must not claim one.
        expect(CARD_PATHS.has(path), path).toBe(false);
      } else {
        const imagePath = image.slice(image.indexOf('/og/'));
        expect(ALL_PATHS, path).toContain(imagePath);
        expect(imagePath, path).toBe(ogImagePath(path));
      }
      for (const match of html.matchAll(/href="([^"]+)"/g)) {
        const href = match[1]!;
        if (!href.startsWith('/') || href.startsWith('//')) continue;
        const target = href.split('#')[0]!.split('?')[0]!;
        if (target === '' || isFile(target)) continue;
        links.set(target, path);
      }
    }
    expect(titles.size).toBeGreaterThan(0);
    for (const [target, source] of links) {
      if (target === '/ui/docs') continue;
      const res = await get(target);
      expect([200, 308], `${source} links to ${target}`).toContain(res.status);
    }
  }, 180_000);
});
