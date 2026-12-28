import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createApp } from '@tupik/core';
import { h } from 'preact';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { bytesTable, checkedBudgets, measurePages, overBudget, pageLinks } from '../build-report.js';
import { createPages, definePage, island } from '../index.js';
import { clearPrerender } from '../prerender-registry.js';
import { tupikPages } from '../vite.js';
import type { AuditManifest } from '../vite.js';
import { buildSite, failedOut } from './build-fixture.js';
import type { BuiltSite, FixtureApp, FixtureSite } from './build-fixture.js';

const Counter = island('Counter', ({ count }: { count: number }) => h('i', null, count));

/** A client build as Vite writes it: the entry imports a shared chunk, the island is a dynamic chunk with its own styles. */
const client = {
  'assets/client.js': 'c'.repeat(1000),
  'assets/preact.js': 'p'.repeat(500),
  'assets/Counter.js': 'i'.repeat(300),
  'assets/Other.js': 'o'.repeat(7000),
  'assets/app.css': 'a'.repeat(200),
  'assets/counter.css': 's'.repeat(50),
};
const manifest = {
  'src/client.ts': { file: 'assets/client.js', src: 'src/client.ts', isEntry: true, imports: ['_preact.js'], dynamicImports: ['src/islands/Counter.tsx'], css: ['assets/app.css'] },
  '_preact.js': { file: 'assets/preact.js' },
  'src/islands/Counter.tsx': { file: 'assets/Counter.js', src: 'src/islands/Counter.tsx', isDynamicEntry: true, imports: ['_preact.js'], css: ['assets/counter.css'] },
  'src/islands/Other.tsx': { file: 'assets/Other.js', src: 'src/islands/Other.tsx', isDynamicEntry: true },
};

function app(base = '/'): () => FixtureApp {
  return () => {
    const pages = createPages({
      assets: { scripts: [`${base}assets/client.js`], styles: [`${base}assets/app.css`] },
      pages: {
        '/pages/index.tsx': definePage({ access: 'public', prerender: true, component: () => h('main', null, 'home') }),
        '/pages/counter.tsx': definePage({ access: 'public', prerender: true, component: () => h('main', null, h(Counter, { count: 1 })) }),
        '/pages/blog/[slug].tsx': definePage({
          access: 'public',
          prerender: () => [{ slug: 'a' }, { slug: 'long' }],
          props: z.object({ body: z.string() }),
          load: (ctx) => ({ body: ctx.params['slug'] === 'long' ? 'x'.repeat(2000) : 'short' }),
          component: ({ body }) => h('article', null, body),
        }),
        '/pages/_404.tsx': definePage({ access: 'public', component: () => h('p', null, 'lost') }),
      },
    });
    return createApp().register(pages).notFound(pages.notFound);
  };
}

const site = (base?: string): FixtureSite => ({ app: app(base), client, manifest, ...(base === undefined ? {} : { base }) });

let built: BuiltSite | undefined;
afterEach(async () => {
  await built?.remove();
  built = undefined;
  clearPrerender();
});

const tableOf = (logs: readonly string[]): string[] => (logs.find((message) => message.startsWith('tupik-pages: bytes per route')) ?? '').split('\n');
const cells = (table: readonly string[], route: string): string[] => (table.find((row) => row.trim().startsWith(route + ' ')) ?? '').trim().split(/\s{2,}/);

describe('bytes per route', () => {
  it('prints html, css and js of every route, with 0 B of js for a page without islands', async () => {
    built = await buildSite({}, site());

    const table = tableOf(built.logs);
    expect(table[0]).toBe('tupik-pages: bytes per route (not compressed; the largest page of each route)');
    expect(table[1]?.trim().split(/\s+/)).toEqual(['route', 'pages', 'html', 'css', 'js']);
    expect(cells(table, '/').slice(1, 2)).toEqual(['1']);
    expect(cells(table, '/').slice(3)).toEqual(['200 B', '0 B']);
    // The entry, the chunk it imports and the chunk of the island on the page; the styles of both.
    expect(cells(table, '/counter').slice(3)).toEqual(['250 B', '1.8 kB']);
    // One row for the route, with the larger of its two pages.
    expect(cells(table, '/blog/:slug').slice(1, 2)).toEqual(['2']);
    expect(Number.parseFloat(cells(table, '/blog/:slug')[2] ?? '')).toBeGreaterThan(2);
    expect(cells(table, '/404.html').slice(3)).toEqual(['200 B', '0 B']);
    expect(table).toHaveLength(6);
  });

  it('resolves the asset URLs under the base', async () => {
    built = await buildSite({}, site('/docs/'));

    expect(cells(tableOf(built.logs), '/counter').slice(3)).toEqual(['250 B', '1.8 kB']);
  });
});

describe('scripts loaded on demand', () => {
  /** The island loads two screens later; one shares a chunk with the island and loads a third, and one imports the entry back. */
  const lazyClient = { ...client, 'assets/A.js': 'a'.repeat(4000), 'assets/B.js': 'b'.repeat(600), 'assets/C.js': 'c'.repeat(70), 'assets/util.js': 'u'.repeat(5) };
  const lazyManifest = {
    ...manifest,
    'src/client.ts': { ...manifest['src/client.ts'], dynamicImports: ['src/islands/Counter.tsx', 'src/islands/Other.tsx'] },
    'src/islands/Counter.tsx': { ...manifest['src/islands/Counter.tsx'], dynamicImports: ['src/screens/A.tsx', 'src/screens/B.tsx', 'missing'] },
    'src/screens/A.tsx': { file: 'assets/A.js', src: 'src/screens/A.tsx', isDynamicEntry: true, imports: ['_preact.js', '_util.js'], dynamicImports: ['src/screens/C.tsx'] },
    'src/screens/B.tsx': { file: 'assets/B.js', src: 'src/screens/B.tsx', isDynamicEntry: true, imports: ['src/client.ts', '_util.js'] },
    'src/screens/C.tsx': { file: 'assets/C.js', src: 'src/screens/C.tsx', isDynamicEntry: true, dynamicImports: ['src/screens/A.tsx'] },
    '_util.js': { file: 'assets/util.js' },
  };

  it('are printed and written to the manifest, apart from js and from the budget', async () => {
    built = await buildSite({ budgets: { js: 1800 } }, { ...site(), client: lazyClient, manifest: lazyManifest });

    const table = tableOf(built.logs);
    expect(table[1]?.trim().split(/\s{2,}/)).toEqual(['route', 'pages', 'html', 'css', 'js', 'js on demand']);
    // A, B, C and util, once each: not the entry, nor the other island it loads.
    expect(cells(table, '/counter').slice(3)).toEqual(['250 B', '1.8 kB', '4.7 kB']);
    expect(cells(table, '/').slice(3)).toEqual(['200 B', '0 B', '0 B']);
    const { routes } = JSON.parse(await readFile(join(built.out, 'tupik-pages.json'), 'utf8')) as AuditManifest;
    expect(routes.find((route) => route.path === '/counter')?.bytes).toMatchObject({ js: 1800, jsOnDemand: 4675 });
    expect(routes.find((route) => route.path === '/')?.bytes).not.toHaveProperty('jsOnDemand');
  });

  it('have no column when no page has them', async () => {
    built = await buildSite({}, site());
    expect(tableOf(built.logs)[1]).not.toContain('demand');
  });
});

describe('budgets', () => {
  it('passes when every page is within its budgets', async () => {
    built = await buildSite({ budgets: { js: 1800, css: 250, html: 10_000 } }, site());

    expect(built.logs).toContain('tupik-pages: prerendered 5 pages');
  });

  it('fails the build naming the page, its route and the kind over the budget', async () => {
    const failed = await buildSite({ budgets: { js: 1799, html: 1500 } }, site()).catch((error: unknown) => error);

    expect(failed).toBeInstanceOf(Error);
    built = { ...failedOut(failed), logs: [] };
    const lines = (failed as Error).message.split('\n');
    expect(lines[0]).toBe('tupik-pages: over the budget (`budgets`, bytes not compressed):');
    expect(lines[1]).toMatch(/^ {2}\/blog\/long \(route \/blog\/:slug\): html is \d+ B, over the budget of 1500 B$/);
    expect(lines[2]).toBe('  /counter: js is 1800 B, over the budget of 1799 B');
    expect(lines).toHaveLength(3);
  });

  it('a js budget of 0 allows only pages without islands', async () => {
    const failed = await buildSite({ budgets: { js: 0 } }, site()).catch((error: unknown) => error);

    built = { ...failedOut(failed), logs: [] };
    expect((failed as Error).message.split('\n').slice(1)).toEqual(['  /counter: js is 1800 B, over the budget of 0 B']);
  });

  it('refuses a budget that is not a whole number of bytes, or of an unknown kind', () => {
    expect(() => tupikPages({ budgets: { js: -1 } })).toThrow('tupik-pages: `budgets.js` must be a whole number of bytes, zero or more');
    expect(() => tupikPages({ budgets: { css: 1.5 } })).toThrow(/`budgets.css` must be a whole number/);
    expect(() => tupikPages({ budgets: { html: '1kb' } as never })).toThrow(/`budgets.html` must be a whole number/);
    expect(() => tupikPages({ budgets: { images: 1 } as never })).toThrow('tupik-pages: `budgets.images` is not a budget; use html, css or js');
    expect(() => tupikPages({ budgets: 5 as never })).toThrow(/`budgets` must be an object/);
    expect(checkedBudgets(undefined)).toEqual({});
  });
});

describe('pageLinks', () => {
  it('reads scripts, stylesheets, module preloads and islands, in either quote style', () => {
    const html =
      `<link rel="stylesheet" href="/a.css?v=1&amp;x=2"><link href='/b.css' rel='preload stylesheet'><link rel="icon" href="/i.png">` +
      `<link rel="modulepreload" href="/m.js"><link rel="stylesheet"><script type="module" src="/c.js"></script><script>inline()</script>` +
      `<tupik-island data-island="A" data-props="{}"></tupik-island><tupik-island data-island="A"></tupik-island><tupik-island data-island="B">`;

    expect(pageLinks('/x', html)).toEqual({
      path: '/x',
      html: Buffer.byteLength(html),
      scripts: ['/c.js', '/m.js'],
      styles: ['/a.css?v=1&x=2', '/b.css'],
      islands: ['A', 'B'],
    });
    expect(pageLinks('/y', 'é').html).toBe(2);
  });
});

describe('measurePages', () => {
  it('counts only files of the client folder, each once, and nothing when there is no manifest', async () => {
    built = await buildSite({ prerender: true }, { app: () => ({ fetch: () => new Response('x') }), client: { 'a.js': '12345', 'a.css': '123' } });
    const folder = built.out + '/client';
    const page = {
      path: '/',
      html: 10,
      scripts: ['/a.js', '/a.js?again', 'https://cdn.example/x.js', '//cdn.example/y.js', '/missing.js', '/../outside.js', '/%E0%A4%A.js', 'data:text/javascript,1'],
      styles: ['/a.css', 'https://cdn.example/x.css', '/%zz.css'],
      islands: ['A.b', 'Missing'],
    };

    expect(await measurePages([page], folder, '/')).toEqual([{ path: '/', html: 10, css: 3, js: 5 }]);
    // A base without the trailing slash, and a URL that does not start with it.
    expect(await measurePages([{ ...page, scripts: ['/site/a.js', '/a.js'] }], folder, '/site')).toEqual([{ path: '/', html: 10, css: 3, js: 5 }]);
  });
});

describe('bytesTable and overBudget', () => {
  it('formats sizes, sorts the routes and says how many are left out', () => {
    const pages = Array.from({ length: 102 }, (_, index) => ({ path: `/p${String(index).padStart(3, '0')}`, html: 999, css: 1000, js: 123_456 }));
    const table = bytesTable(pages, () => undefined).split('\n');

    expect(table[2]?.trim().split(/\s{2,}/)).toEqual(['/p000', '1', '999 B', '1.0 kB', '123 kB']);
    expect(table).toHaveLength(103);
    expect(table.at(-1)).toBe('  ... and 2 more routes');
  });

  it('names the page alone when it is its own route', () => {
    const page = { path: '/a', html: 2, css: 0, js: 0 };

    expect(overBudget([page], { html: 1 }, () => '/a')).toEqual(['/a: html is 2 B, over the budget of 1 B']);
    expect(overBudget([page], { html: 2, css: 0 }, () => undefined)).toEqual([]);
    expect(overBudget([page], {}, () => undefined)).toEqual([]);
  });
});
