import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createApp } from '@tupik/core';
import { h } from 'preact';
import { afterEach, describe, expect, it } from 'vitest';
import { measurePages } from '../build-report.js';
import { createPages, definePage, island, islandPreloads, withModulePreloads } from '../index.js';
import { clearPrerender } from '../prerender-registry.js';
import { buildSite, failedOut } from './build-fixture.js';
import type { BuiltSite, FixtureApp, FixtureSite } from './build-fixture.js';

/** A client build as Vite writes it: islands are dynamic chunks of the entry, two of them share a chunk. */
const manifest = {
  'src/client.ts': { file: 'assets/client.js', src: 'src/client.ts', isEntry: true, imports: ['_preact.js'], dynamicImports: ['src/islands/Counter.tsx', 'src/islands/admin/UserTable.tsx', 'src/islands/Chart.tsx'] },
  '_preact.js': { file: 'assets/preact.js' },
  '_signals.js': { file: 'assets/signals.js', imports: ['_preact.js'] },
  '_table.js': { file: 'assets/table.js', imports: ['_signals.js'], dynamicImports: ['src/islands/Chart.tsx'] },
  'src/islands/Counter.tsx': { file: 'assets/Counter.js', src: 'src/islands/Counter.tsx', isDynamicEntry: true, imports: ['src/client.ts', '_signals.js'] },
  'src/islands/admin/UserTable.tsx': { file: 'assets/UserTable.js', src: 'src/islands/admin/UserTable.tsx', isDynamicEntry: true, imports: ['_table.js', '_gone.js'] },
  'src/islands/Chart.tsx': { file: 'assets/Chart.js', src: 'src/islands/Chart.tsx', isDynamicEntry: true },
  'src/islands/UserTable.tsx': { file: 'assets/FlatTable.js', src: 'src/islands/UserTable.tsx', isDynamicEntry: true },
};

describe('islandPreloads', () => {
  it('lists the chunk of each island and the chunks it imports, through the imports of those', () => {
    expect(islandPreloads(manifest, ['admin-UserTable'])).toEqual(['/assets/UserTable.js', '/assets/table.js', '/assets/signals.js', '/assets/preact.js']);
  });

  it('finds an island of a subfolder by the name the client derives, not by its file name', () => {
    expect(islandPreloads(manifest, ['UserTable'])).toEqual(['/assets/FlatTable.js']);
  });

  it('leaves out the chunks of other islands, which a chunk only loads on demand', () => {
    expect(islandPreloads(manifest, ['admin-UserTable'])).not.toContain('/assets/Chart.js');
  });

  it('leaves out the client entry, which the page already loads as a script', () => {
    expect(islandPreloads(manifest, ['Counter'])).toEqual(['/assets/Counter.js', '/assets/signals.js', '/assets/preact.js']);
  });

  it('lists a chunk two islands share once, in the order of first use', () => {
    expect(islandPreloads(manifest, ['Counter', 'admin-UserTable', 'Counter'])).toEqual([
      '/assets/Counter.js',
      '/assets/signals.js',
      '/assets/preact.js',
      '/assets/UserTable.js',
      '/assets/table.js',
    ]);
  });

  it('ignores an island that has no chunk in the manifest', () => {
    expect(islandPreloads(manifest, ['Missing', 'Chart'])).toEqual(['/assets/Chart.js']);
    expect(islandPreloads({}, ['Counter'])).toEqual([]);
  });

  it('ignores a name that two lazy chunks derive, since either could be the island', () => {
    const twice = { ...manifest, 'src/lib/Chart.ts': { file: 'assets/lib-chart.js', src: 'src/lib/Chart.ts', isDynamicEntry: true } };
    expect(islandPreloads(twice, ['Chart', 'Counter'])).toEqual(['/assets/Counter.js', '/assets/signals.js', '/assets/preact.js']);
  });

  it('reads the name from the key when a chunk has no src, and never from a chunk that is not a dynamic entry', () => {
    const keyed = { 'src/islands/nav/Menu.tsx': { file: 'assets/Menu.js', isDynamicEntry: true }, 'src/islands/Static.tsx': { file: 'assets/Static.js', src: 'src/islands/Static.tsx' } };
    expect(islandPreloads(keyed, ['nav-Menu', 'Static'])).toEqual(['/assets/Menu.js']);
  });

  it('starts every href with the base', () => {
    expect(islandPreloads(manifest, ['Chart'], '/docs/')).toEqual(['/docs/assets/Chart.js']);
    expect(islandPreloads(manifest, ['Chart'], '/docs')).toEqual(['/docs/assets/Chart.js']);
  });
});

describe('withModulePreloads', () => {
  it('writes one link per href before </head>, in order and each once', () => {
    expect(withModulePreloads('<html><head><title>t</title></head><body></body></html>', ['/a.js', '/b.js', '/a.js'], '/')).toBe(
      '<html><head><title>t</title><link rel="modulepreload" href="/a.js"><link rel="modulepreload" href="/b.js"></head><body></body></html>',
    );
  });

  it('escapes the href and uses the first </head> in any letter case', () => {
    expect(withModulePreloads('<HEAD></HEAD><body></head></body>', ['/a"&.js'], '/')).toBe('<HEAD><link rel="modulepreload" href="/a&quot;&amp;.js"></HEAD><body></head></body>');
  });

  it('returns the document as it is when there is nothing to preload', () => {
    expect(withModulePreloads('<p>no head</p>', [], '/fragment')).toBe('<p>no head</p>');
  });

  it('refuses a document without </head>, naming the page', () => {
    expect(() => withModulePreloads('<p>no head</p>', ['/a.js'], '/fragment')).toThrow(
      'tupik-pages: `preloadIslands` found no </head> in /fragment to write the modulepreload links before',
    );
  });
});

const Counter = island('Counter', ({ count }: { count: number }) => h('i', null, count));
const UserTable = island('admin-UserTable', () => h('table', null));

function app(document?: (page: { body: string }) => string): () => FixtureApp {
  return () => {
    const pages = createPages({
      assets: { scripts: ['/assets/client.js'] },
      ...(document === undefined ? {} : { document }),
      pages: {
        '/pages/index.tsx': definePage({ access: 'public', prerender: true, component: () => h('main', null, 'home') }),
        '/pages/admin.tsx': definePage({
          access: 'public',
          prerender: true,
          component: () => h('main', null, h(UserTable, {}), h(Counter, { count: 1 }), h(Counter, { count: 2 })),
        }),
        '/pages/_404.tsx': definePage({ access: 'public', component: () => h('p', null, h(Counter, { count: 0 })) }),
      },
    });
    return createApp().register(pages).notFound(pages.notFound);
  };
}

const site = (extra: Partial<FixtureSite> = {}): FixtureSite => ({ app: app(), manifest, ...extra });

let built: BuiltSite | undefined;
afterEach(async () => {
  await built?.remove();
  built = undefined;
  clearPrerender();
});

const linksOf = (html: string): string[] => [...html.matchAll(/<link rel="modulepreload" href="([^"]+)">/g)].map((match) => match[1] ?? '');

describe('tupikPages({ preloadIslands })', () => {
  it('writes nothing by default: every file is the same as without the option', async () => {
    built = await buildSite({}, site());
    const files = ['index.html', 'admin/index.html', '404.html'];
    const plain = await Promise.all(files.map((file) => readFile(join(built?.out ?? '', 'client', file), 'utf8')));
    await built.remove();
    clearPrerender();
    built = await buildSite({ preloadIslands: false }, site());
    const off = await Promise.all(files.map((file) => readFile(join(built?.out ?? '', 'client', file), 'utf8')));

    expect(off).toEqual(plain);
    expect(plain.join('')).not.toContain('modulepreload');
  });

  it('preloads the chunks of the islands of each page, before </head>, in the order the page uses them', async () => {
    built = await buildSite({}, site());
    const plain = await readFile(join(built.out, 'client', 'admin', 'index.html'), 'utf8');
    const plainHome = await readFile(join(built.out, 'client', 'index.html'), 'utf8');
    await built.remove();
    clearPrerender();
    built = await buildSite({ preloadIslands: true }, site());
    const admin = await readFile(join(built.out, 'client', 'admin', 'index.html'), 'utf8');

    const hrefs = ['/assets/UserTable.js', '/assets/table.js', '/assets/signals.js', '/assets/preact.js', '/assets/Counter.js'];
    expect(linksOf(admin)).toEqual(hrefs);
    // Nothing else changed: the links sit right before </head>.
    expect(admin).toBe(plain.replace('</head>', hrefs.map((href) => `<link rel="modulepreload" href="${href}">`).join('') + '</head>'));
    // A page without islands stays as it was, and the 404 page gets the links of its own island.
    expect(await readFile(join(built.out, 'client', 'index.html'), 'utf8')).toBe(plainHome);
    expect(linksOf(await readFile(join(built.out, 'client', '404.html'), 'utf8'))).toEqual(['/assets/Counter.js', '/assets/signals.js', '/assets/preact.js']);
  });

  it('counts the chunk of an island of a subfolder in the bytes of its page, with or without the links', async () => {
    const client = { 'assets/client.js': 'c'.repeat(100), 'assets/preact.js': 'p'.repeat(10), 'assets/UserTable.js': 'u'.repeat(1000), 'assets/FlatTable.js': 'f'.repeat(5000) };
    built = await buildSite({}, site({ client }));
    const page = { path: '/admin', html: 1, scripts: ['/assets/client.js'], styles: [], islands: ['admin-UserTable'] };

    // The entry and its import, and the chunk of `admin/UserTable.tsx`, not the one of `UserTable.tsx`.
    expect(await measurePages([page], join(built.out, 'client'), '/')).toEqual([{ path: '/admin', html: 1, css: 0, js: 1110 }]);
  });

  it('starts the links with the base of the site', async () => {
    built = await buildSite({ preloadIslands: true }, site({ base: '/docs/' }));
    expect(linksOf(await readFile(join(built.out, 'client', 'admin', 'index.html'), 'utf8'))[0]).toBe('/docs/assets/UserTable.js');
  });

  it('passes the link check with the links in place', async () => {
    built = await buildSite({ preloadIslands: true, checkLinks: true }, site());
    expect(linksOf(await readFile(join(built.out, 'client', 'admin', 'index.html'), 'utf8'))).toHaveLength(5);
  });

  it('fails the build when a page with islands has no </head>, naming the page', async () => {
    const error: unknown = await buildSite({ preloadIslands: true }, site({ app: app(({ body }) => `<!doctype html><body>${body}</body>`) })).catch((caught: unknown) => caught);
    await failedOut(error).remove();
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toBe('tupik-pages: `preloadIslands` found no </head> in /admin to write the modulepreload links before');
  });

  it('fails the build when the client manifest cannot be read', async () => {
    const error: unknown = await buildSite({ preloadIslands: true }, { app: app() }).catch((caught: unknown) => caught);
    await failedOut(error).remove();
    expect((error as Error).message).toContain('tupik-pages: `preloadIslands` could not read the client manifest');
  });
});
