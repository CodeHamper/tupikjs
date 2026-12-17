import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createApp } from '@tupik/core';
import { h } from 'preact';
import { afterEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { defineCollection } from '../content.js';
import { createPages, definePage, island } from '../index.js';
import { buildFingerprint, filesHash, isInside, openPrerenderCache } from '../incremental.js';
import { prerenderEntries } from '../prerender.js';
import { clearPrerender, collectPrerenderEntries, registerPrerender, registerStaticPaths } from '../prerender-registry.js';
import { tupikPages } from '../vite.js';
import type { TupikPagesOptions } from '../vite.js';
import { buildSite, failedOut } from './build-fixture.js';
import type { BuiltSite, FixtureApp, FixtureSite } from './build-fixture.js';

const Clock = island('Clock', ({ zone }: { zone: string }) => h('time', null, zone));
const Post = z.object({ slug: z.string(), title: z.string(), body: z.string() });

/** What stands for the data outside the bundle: a post store a loader reads, with a revision per post. */
interface Store {
  posts: Record<string, { title: string; body: string; rev: string }>;
  /** How many times each page was rendered, by path. */
  readonly renders: Record<string, number>;
}

const newStore = (): Store => ({
  posts: {
    first: { title: 'First', body: 'one', rev: '1' },
    second: { title: 'Second', body: 'two', rev: '1' },
  },
  renders: {},
});

/**
 * A site with keyed posts (one key per post, from its revision), a keyed home with an island, an about page without
 * a key, a page rendered per request, a `staticPaths` file, a 404 page, redirects and a sitemap.
 */
function site(store: Store): () => FixtureApp {
  const count = (path: string): void => void (store.renders[path] = (store.renders[path] ?? 0) + 1);
  return () => {
    const pages = createPages({
      assets: { scripts: ['/assets/app.js'], styles: ['/assets/app.css'] },
      sitemap: { origin: 'https://example.com' },
      redirects: { '/old': '/about' },
      staticPaths: () => ['/feed.txt'],
      pages: {
        '/pages/index.tsx': definePage({
          access: 'public',
          prerender: true,
          prerenderKey: 'home-1',
          props: z.object({ slugs: z.array(z.string()) }),
          load: () => (count('/'), { slugs: Object.keys(store.posts) }),
          component: ({ slugs }) =>
            h('main', null, h(Clock, { zone: 'UTC' }), slugs.map((slug) => h('a', { href: `/blog/${slug}` }, slug)), h('a', { href: '/about#team' }, 'about')),
        }),
        '/pages/blog/[slug].tsx': definePage({
          access: 'public',
          prerender: () => Object.keys(store.posts).map((slug) => ({ slug })),
          prerenderKey: ({ slug }) => store.posts[slug ?? '']?.rev,
          props: Post,
          load: (ctx) => {
            const slug = ctx.params.slug ?? '';
            count(`/blog/${slug}`);
            return { slug, ...(store.posts[slug] ?? { title: '?', body: '?' }) };
          },
          title: ({ title }) => title,
          component: ({ title, body }) => h('article', null, h('h1', null, title), h('p', null, body)),
        }),
        '/pages/about.tsx': definePage({
          access: 'public',
          prerender: true,
          props: z.object({}),
          load: () => (count('/about'), {}),
          component: () => h('p', { id: 'team' }, 'about'),
        }),
        '/pages/live.tsx': definePage({ access: 'public', component: () => h('p', null, 'live') }),
        '/pages/_404.tsx': definePage({ access: 'public', component: () => h('p', null, 'not found') }),
      },
    });
    const app = createApp({ authenticate: () => null }).register(pages).notFound(pages.notFound);
    return {
      fetch: (request: Request) => {
        if (new URL(request.url).pathname !== '/feed.txt') return app.fetch(request);
        count('/feed.txt');
        return new Response(Object.keys(store.posts).join('\n'), { headers: { 'content-type': 'text/plain' } });
      },
    };
  };
}

const CLIENT: Pick<FixtureSite, 'client' | 'manifest'> = {
  client: { 'assets/app.js': 'x'.repeat(100), 'assets/app.css': 'y'.repeat(20), 'assets/Clock.js': 'z'.repeat(40) },
  manifest: {
    'src/client.ts': { file: 'assets/app.js', src: 'src/client.ts', isEntry: true, css: ['assets/app.css'], dynamicImports: ['src/islands/Clock.tsx'] },
    'src/islands/Clock.tsx': { file: 'assets/Clock.js', src: 'src/islands/Clock.tsx', isDynamicEntry: true },
  },
};

/** Every file of the output folder except the cache, by relative path. */
async function outputOf(out: string): Promise<Record<string, string>> {
  const files: Record<string, string> = {};
  for (const entry of await readdir(out, { recursive: true, withFileTypes: true })) {
    const file = join(entry.parentPath, entry.name);
    const name = file.slice(out.length + 1);
    if (!entry.isFile() || name.startsWith('.tupik-cache') || name.startsWith('server')) continue;
    files[name] = await readFile(file, 'utf8');
  }
  return files;
}

const roots: BuiltSite[] = [];
afterEach(async () => {
  for (const built of roots.splice(0)) await built.remove();
  clearPrerender();
});

/** Builds the site, into the root of `previous` when one is given. */
async function build(store: Store, options: TupikPagesOptions, previous?: BuiltSite, extra: Partial<FixtureSite> = {}): Promise<BuiltSite> {
  const built = await buildSite(options, { app: site(store), ...CLIENT, ...(previous === undefined ? {} : { root: previous.root }), ...extra });
  if (previous === undefined) roots.push(built);
  return built;
}

const reusedOf = (built: BuiltSite): string | undefined => built.logs.find((line) => line.includes('incremental: reused'));
const cacheOf = (built: BuiltSite): string => join(built.out, '.tupik-cache');

describe('tupikPages({ incremental })', () => {
  it('renders everything on the first build and reuses the keyed pages on the next, with the same output', async () => {
    const store = newStore();
    const first = await build(store, { incremental: true });
    expect(store.renders).toEqual({ '/': 1, '/blog/first': 1, '/blog/second': 1, '/about': 1, '/feed.txt': 1 });
    expect(reusedOf(first)).toBe('tupik-pages: incremental: reused 0 of 5 prerendered paths');
    const before = await outputOf(first.out);

    const second = await build(store, { incremental: true }, first);

    // The keyed pages did not run their loader again; the page without a key and the static path always do.
    expect(store.renders).toEqual({ '/': 1, '/blog/first': 1, '/blog/second': 1, '/about': 2, '/feed.txt': 2 });
    expect(reusedOf(second)).toBe('tupik-pages: incremental: reused 3 of 5 prerendered paths');
    expect(await outputOf(second.out)).toEqual(before);
    expect(Object.keys(before).sort()).toEqual([
      'client/.vite/manifest.json',
      'client/404.html',
      'client/_redirects',
      'client/about/index.html',
      'client/assets/Clock.js',
      'client/assets/app.css',
      'client/assets/app.js',
      'client/blog/first/index.html',
      'client/blog/second/index.html',
      'client/feed.txt',
      'client/index.html',
      'client/sitemap.xml',
      'tupik-pages.json',
    ]);
  });

  it('writes the same files as a build without it, through every other option of the build', async () => {
    const options: TupikPagesOptions = { preloadIslands: true, checkLinks: true, budgets: { html: 100_000 }, prerenderConcurrency: 3 };
    const plain = await build(newStore(), options);
    const expected = await outputOf(plain.out);

    const store = newStore();
    const first = await build(store, { ...options, incremental: true });
    expect(await outputOf(first.out)).toEqual(expected);
    const second = await build(store, { ...options, incremental: true }, first);
    expect(reusedOf(second)).toContain('reused 3 of 5');
    expect(await outputOf(second.out)).toEqual(expected);

    // The reused pages are in the audit manifest and in the bytes table as rendered ones are.
    const manifest = JSON.parse(expected['tupik-pages.json'] ?? '') as { routes: { path: string; prerendered: number; islands?: unknown; bytes?: unknown }[] };
    expect(manifest.routes.find((route) => route.path === '/')).toMatchObject({ prerendered: 1, islands: [{ name: 'Clock', classified: [] }] });
    expect(manifest.routes.find((route) => route.path === '/blog/:slug')).toMatchObject({ prerendered: 2, bytes: { css: 20, js: 0 } });
    expect(second.logs.find((line) => line.includes('bytes per route'))).toBe(plain.logs.find((line) => line.includes('bytes per route')));
    expect(expected['client/index.html']).toContain('<link rel="modulepreload" href="/assets/Clock.js">');
  });

  it('renders a page again when its key changes, and only that page', async () => {
    const store = newStore();
    const first = await build(store, { incremental: true });
    store.posts['second'] = { title: 'Second, edited', body: 'two and a half', rev: '2' };

    const second = await build(store, { incremental: true }, first);

    expect(store.renders).toMatchObject({ '/': 1, '/blog/first': 1, '/blog/second': 2 });
    expect(reusedOf(second)).toContain('reused 2 of 5');
    expect(await readFile(join(second.out, 'client/blog/second/index.html'), 'utf8')).toContain('Second, edited');

    // The new render is what the next build reuses.
    const third = await build(store, { incremental: true }, second);
    expect(store.renders).toMatchObject({ '/blog/second': 2 });
    expect(await readFile(join(third.out, 'client/blog/second/index.html'), 'utf8')).toContain('Second, edited');
  });

  it('keeps the old page when the data changes under the same key: the key is all the build compares', async () => {
    const store = newStore();
    const first = await build(store, { incremental: true });
    store.posts['first'] = { title: 'Changed without a new revision', body: 'x', rev: '1' };

    const second = await build(store, { incremental: true }, first);

    expect(await readFile(join(second.out, 'client/blog/first/index.html'), 'utf8')).toContain('<h1>First</h1>');
  });

  it('renders a page whose key function returns undefined, and never stores it', async () => {
    const store = newStore();
    const first = await build(store, { incremental: true });
    // A post added without a revision: `prerenderKey` gives undefined for it.
    store.posts['draft'] = { title: 'Draft', body: 'd', rev: undefined as unknown as string };

    const second = await build(store, { incremental: true }, first);
    const third = await build(store, { incremental: true }, second);

    expect(store.renders['/blog/draft']).toBe(2);
    expect(reusedOf(third)).toContain('reused 3 of 6');
  });

  it('renders every page when the server bundle, the client manifest or the lock file changed', async () => {
    const store = newStore();
    let last = await build(store, { incremental: true }, undefined, { files: { 'pnpm-lock.yaml': 'lockfileVersion: 9\n' } });
    const changes: Partial<FixtureSite>[] = [
      { serverCode: '// a component changed\n' },
      { serverCode: '// a component changed\n', manifest: { ...(CLIENT.manifest as object), 'src/extra.ts': { file: 'assets/extra.js' } } },
      { serverCode: '// a component changed\n', files: { 'pnpm-lock.yaml': 'lockfileVersion: 9\n# a dependency was updated\n' } },
    ];
    let renders = 1;
    for (const change of changes) {
      last = await build(store, { incremental: true }, last, change);
      renders += 1;
      expect(store.renders).toMatchObject({ '/': renders, '/blog/first': renders, '/blog/second': renders });
      expect(reusedOf(last)).toContain('reused 0 of 5');
      expect(last.logs).toContain(
        'tupik-pages: incremental: the cache is not used (the server bundle, the client assets or the dependencies changed since it was written); rendering every page',
      );
    }
    // Nothing changed since the last one: its cache is used.
    last = await build(store, { incremental: true }, last, changes[2]);
    expect(reusedOf(last)).toContain('reused 3 of 5');
  });

  it('falls back to a full render when the cache index is damaged', async () => {
    const store = newStore();
    const first = await build(store, { incremental: true });
    const expected = await outputOf(first.out);
    const damaged: readonly (readonly [string, string])[] = [
      ['{ not json', 'its index is not valid JSON'],
      ['{"version":99,"fingerprint":"x","pages":{}}', 'its index is of another format'],
      ['{"version":1,"fingerprint":"x","pages":{"/":{"key":"short","body":"short","contentType":"text/html","renders":[]}}}', 'its index is damaged'],
      ['[]', 'its index is of another format'],
    ];
    let renders = 1;
    let last = first;
    for (const [index, reason] of damaged) {
      await writeFile(join(cacheOf(last), 'index.json'), index);
      last = await build(store, { incremental: true }, last);
      renders += 1;
      expect(store.renders).toMatchObject({ '/': renders, '/blog/first': renders, '/blog/second': renders });
      expect(last.logs).toContain(`tupik-pages: incremental: the cache is not used (${reason}); rendering every page`);
      expect(await outputOf(last.out)).toEqual(expected);
    }
    // The damaged index was replaced by the one of the build that ignored it.
    last = await build(store, { incremental: true }, last);
    expect(reusedOf(last)).toContain('reused 3 of 5');
  });

  it('renders a page whose stored body is missing or was changed', async () => {
    const store = newStore();
    const first = await build(store, { incremental: true });
    const expected = await outputOf(first.out);
    const bodies = (await readdir(join(cacheOf(first), 'pages'))).sort();
    expect(bodies).toHaveLength(3);
    await rm(join(cacheOf(first), 'pages', bodies[0] ?? ''));
    await writeFile(join(cacheOf(first), 'pages', bodies[1] ?? ''), '<p>edited by hand</p>');

    const second = await build(store, { incremental: true }, first);

    expect(reusedOf(second)).toContain('reused 1 of 5');
    expect(await outputOf(second.out)).toEqual(expected);
  });

  it('drops from the cache a page the build no longer lists', async () => {
    const store = newStore();
    const first = await build(store, { incremental: true });
    delete store.posts['second'];
    // The home lists the posts, so its key has to change with them; here it does not, and its links would go stale.
    const second = await build(store, { incremental: true }, first);

    const index = JSON.parse(await readFile(join(cacheOf(second), 'index.json'), 'utf8')) as { pages: Record<string, unknown> };
    expect(Object.keys(index.pages)).toEqual(['/', '/blog/first']);
    expect(await readdir(join(cacheOf(second), 'pages'))).toHaveLength(2);
    expect(Object.keys(await outputOf(second.out))).not.toContain('client/blog/second/index.html');
  });

  it('keeps the cache of the last good build when a build fails', async () => {
    const store = newStore();
    const first = await build(store, { incremental: true });
    const index = await readFile(join(cacheOf(first), 'index.json'), 'utf8');
    store.posts['first'] = { title: 'First'.repeat(200), body: 'one', rev: '2' };

    const failed = await build(store, { incremental: true, budgets: { html: 600 } }, first).catch((error: unknown) => error);
    expect(String(failed)).toContain('over the budget');
    expect(await readFile(join(failedOut(failed).out, '.tupik-cache', 'index.json'), 'utf8')).toBe(index);

    // The body of the failed render replaced the stored one, so its hash no longer matches the index: it renders.
    store.posts['first'] = { title: 'First', body: 'one', rev: '1' };
    const third = await build(store, { incremental: true }, first);
    expect(reusedOf(third)).toContain('reused 2 of 5');
    expect(await readFile(join(third.out, 'client/blog/first/index.html'), 'utf8')).toContain('<h1>First</h1>');
  });

  it('keeps the cache in the folder given, and leaves the output folder alone', async () => {
    const store = newStore();
    const first = await build(store, { incremental: '.cache/pages' });
    expect(await readdir(join(first.root, '.cache/pages'))).toEqual(['index.json', 'pages']);
    await expect(readdir(cacheOf(first))).rejects.toThrow();

    const second = await build(store, { incremental: '.cache/pages' }, first);
    expect(reusedOf(second)).toContain('reused 3 of 5');
  });

  it('refuses a cache folder inside the client or the server folder, and an option of another type', async () => {
    for (const dir of ['dist/client/.cache', 'dist/server', 'dist/client']) {
      const failed = await build(newStore(), { incremental: dir }).catch((error: unknown) => error);
      roots.push({ ...failedOut(failed), logs: [] });
      expect(String(failed)).toContain('the `incremental` cache folder must be outside the client and server folders of the build');
    }
    expect(() => tupikPages({ incremental: '' })).toThrow('tupik-pages: `incremental` must be true, false or the path of the cache folder');
    expect(() => tupikPages({ incremental: 1 as never })).toThrow('`incremental` must be true, false or the path');
  });

  it('writes no cache and logs nothing about it without the option', async () => {
    const built = await build(newStore(), { incremental: false });
    await expect(readdir(cacheOf(built))).rejects.toThrow();
    expect(built.logs.some((line) => line.includes('incremental'))).toBe(false);
  });

  it('renders every page again when the llms files would differ from the last build', async () => {
    let loads = 0;
    const app = (): FixtureApp => {
      const pages = createPages({
        pages: {
          '/pages/index.tsx': definePage({
            access: 'public',
            prerender: true,
            prerenderKey: 'docs-1',
            props: z.object({ titles: z.array(z.string()) }),
            // The collection is created inside the loader, so a build that reuses this page never creates it.
            load: () => {
              loads += 1;
              const docs = defineCollection({ schema: z.object({ title: z.string() }), files: { './a.md': '---\ntitle: A\n---\nbody' }, llms: true });
              return { titles: docs.all().map((entry) => entry.data.title) };
            },
            component: ({ titles }) => h('ul', null, titles.map((title) => h('li', null, title))),
          }),
        },
      });
      return createApp({ authenticate: () => null }).register(pages).notFound(pages.notFound);
    };
    const first = await buildSite({ incremental: true, llms: true }, { app });
    roots.push(first);
    const expected = await outputOf(first.out);
    expect(Object.keys(expected)).toContain('client/llms.txt');

    const second = await buildSite({ incremental: true, llms: true }, { app, root: first.root });

    expect(loads).toBe(2);
    expect(second.logs).toContain(
      'tupik-pages: incremental: the llms files differ from the last build, so a reused page may have skipped the collection that feeds them; rendering every page',
    );
    expect(await outputOf(second.out)).toEqual(expected);
  });

  it('reuses pages next to llms files that did not change', async () => {
    let loads = 0;
    const docs = (): unknown => defineCollection({ schema: z.object({ title: z.string() }), files: { './a.md': '---\ntitle: A\n---\nbody' }, llms: true });
    const app = (): FixtureApp => {
      // At module level, as a collection is declared: every build creates it.
      docs();
      const pages = createPages({
        pages: { '/pages/index.tsx': definePage({ access: 'public', prerender: true, prerenderKey: 'k', props: z.object({}), load: () => ((loads += 1), {}), component: () => h('p', null, 'x') }) },
      });
      return createApp({ authenticate: () => null }).register(pages).notFound(pages.notFound);
    };
    const first = await buildSite({ incremental: true, llms: true }, { app });
    roots.push(first);
    const second = await buildSite({ incremental: true, llms: true }, { app, root: first.root });

    expect(loads).toBe(1);
    expect(reusedOf(second)).toContain('reused 1 of 1 prerendered path');
    expect(await outputOf(second.out)).toEqual(await outputOf(first.out));
  });
});

describe('prerenderKey', () => {
  it('is a string that is not empty, or a function', () => {
    const page = { access: 'public', component: () => h('p', null, 'x'), prerender: true } as const;
    expect(() => definePage({ ...page, prerenderKey: '' })).toThrow('definePage: `prerenderKey` must be a string that is not empty, or a function');
    expect(() => definePage({ ...page, prerenderKey: 7 as never })).toThrow('`prerenderKey` must be a string');
    expect(definePage({ ...page, prerenderKey: 'v1' }).prerenderKey).toBe('v1');
  });

  it('gives each path its key lazily, with the parameter set and the locale of the route', async () => {
    const seen: unknown[] = [];
    const entries = await prerenderEntries([
      { pattern: '/', prerender: true, key: 'home' },
      { pattern: '/plain', prerender: true },
      { pattern: '/pt/blog/:slug', prerender: () => [{ slug: 'a' }, { slug: 'b', locale: 'en' }, { slug: 'c' }], locale: 'pt', key: (params) => (seen.push(params), params['slug'] === 'c' ? undefined : `rev-${params['slug']}`) },
    ]);

    expect(entries.map((entry) => entry.path)).toEqual(['/', '/plain', '/pt/blog/a', '/pt/blog/c']);
    expect(seen).toEqual([]);
    expect(await Promise.all(entries.map((entry) => entry.key?.()))).toEqual(['home', undefined, 'rev-a', undefined]);
    expect(seen).toEqual([
      { slug: 'a', locale: 'pt' },
      { slug: 'c', locale: 'pt' },
    ]);
  });

  it('names the path when the key is not a string', async () => {
    const [empty, wrong] = await prerenderEntries([
      { pattern: '/a', prerender: true, key: () => '' },
      { pattern: '/b', prerender: true, key: () => 7 as never },
    ]);
    await expect(empty?.key?.()).rejects.toThrow('pages: prerenderKey of /a must be a string that is not empty, or undefined');
    await expect(wrong?.key?.()).rejects.toThrow('pages: prerenderKey of /b must be a string');
  });

  it('asks the parameter sets once for the paths and the keys, and gives no key to a path listed twice', async () => {
    let listed = 0;
    registerPrerender([{ pattern: '/blog/:slug', prerender: () => ((listed += 1), [{ slug: 'a' }, { slug: 'b' }]), key: ({ slug }) => `k-${slug}` }]);
    registerPrerender([{ pattern: '/plain', prerender: true }]);
    registerStaticPaths(() => ['/blog/b', '/feed.xml']);

    const entries = await collectPrerenderEntries();

    expect(listed).toBe(1);
    expect(entries.map((entry) => entry.path)).toEqual(['/blog/a', '/blog/b', '/plain', '/feed.xml']);
    expect(await Promise.all(entries.map((entry) => entry.key?.()))).toEqual(['k-a', undefined, undefined, undefined]);
  });
});

describe('prerender cache', () => {
  const page = (text: string) => ({ body: new TextEncoder().encode(text), contentType: 'text/html', renders: [{ file: '/pages/a.tsx', pattern: '/a', path: '/a', islands: [] }] });

  it('gives back a page only under the same path, key and fingerprint', async () => {
    const built = await buildSite({}, { app: () => ({ fetch: () => new Response('') }) });
    roots.push(built);
    const dir = join(built.root, 'cache');
    const first = await openPrerenderCache(dir, 'f1');
    expect(first.ignored).toBeUndefined();
    await first.store('/a', 'k1', page('<p>a</p>'));
    await first.commit('0'.repeat(64));

    const same = await openPrerenderCache(dir, 'f1');
    expect(same.llms).toBe('0'.repeat(64));
    expect(await same.reuse('/a', 'k2')).toBeUndefined();
    expect(await same.reuse('/b', 'k1')).toBeUndefined();
    expect(await same.reuse('__proto__', 'k1')).toBeUndefined();
    const hit = await same.reuse('/a', 'k1');
    expect(new TextDecoder().decode(hit?.body)).toBe('<p>a</p>');
    expect(hit?.renders).toEqual(page('').renders);

    const other = await openPrerenderCache(dir, 'f2');
    expect(other.ignored).toContain('changed since it was written');
    expect(other.llms).toBeUndefined();
    expect(await other.reuse('/a', 'k1')).toBeUndefined();
  });

  it('commits only what the build reused or stored, and removes the other bodies', async () => {
    const built = await buildSite({}, { app: () => ({ fetch: () => new Response('') }) });
    roots.push(built);
    const dir = join(built.root, 'cache');
    const first = await openPrerenderCache(dir, 'f');
    await first.store('/a', 'k', page('a'));
    await first.store('/b', 'k', page('b'));
    await first.commit(undefined);
    await mkdir(join(dir, 'pages', 'stray-folder'), { recursive: true });

    const second = await openPrerenderCache(dir, 'f');
    await second.reuse('/a', 'k');
    await second.store('/c', 'k', page('c'));
    await second.commit(undefined);

    const third = await openPrerenderCache(dir, 'f');
    expect(third.llms).toBeUndefined();
    expect(await third.reuse('/a', 'k')).toBeDefined();
    expect(await third.reuse('/b', 'k')).toBeUndefined();
    expect(await third.reuse('/c', 'k')).toBeDefined();
    expect(await readdir(join(dir, 'pages'))).toHaveLength(2);
  });

  it('refuses an index whose renders are not what a build records', async () => {
    const built = await buildSite({}, { app: () => ({ fetch: () => new Response('') }) });
    roots.push(built);
    const dir = join(built.root, 'cache');
    await mkdir(dir, { recursive: true });
    const hash = 'a'.repeat(64);
    const entry = (renders: unknown): string => JSON.stringify({ version: 1, fingerprint: 'f', pages: { '/a': { key: hash, body: hash, contentType: 'text/html', renders } } });
    for (const renders of [[{ file: 1, path: '/a', islands: [] }], [{ file: 'f', path: '/a', pattern: 3, islands: [] }], [{ file: 'f', path: '/a', islands: [{ name: 'X', classified: [{ prop: 1 }] }] }], 'none']) {
      await writeFile(join(dir, 'index.json'), entry(renders));
      expect((await openPrerenderCache(dir, 'f')).ignored).toBe('its index is damaged');
    }
    await writeFile(join(dir, 'index.json'), JSON.stringify({ version: 1, fingerprint: 'f', llms: 'not a hash', pages: {} }));
    expect((await openPrerenderCache(dir, 'f')).ignored).toBe('its index is damaged');
    await writeFile(join(dir, 'index.json'), entry([{ file: 'f', path: '/a', islands: [{ name: 'X', classified: [{ prop: 'p', field: 'f', class: 'pii' }] }] }]));
    expect((await openPrerenderCache(dir, 'f')).ignored).toBeUndefined();
  });
});

describe('buildFingerprint', () => {
  it('changes with the server bundle, the client manifest, the lock file and the base, and with nothing else', async () => {
    const built = await buildSite({}, { app: () => ({ fetch: () => new Response('') }), manifest: { a: { file: 'a.js' } }, client: { 'a.js': 'a' } });
    roots.push(built);
    const source = { root: built.root, server: join(built.out, 'server'), client: join(built.out, 'client'), base: '/' };
    const base = await buildFingerprint(source);
    expect(base).toMatch(/^[0-9a-f]{64}$/);
    expect(await buildFingerprint(source)).toBe(base);

    // A client file the manifest does not name the URL of differently is not part of it.
    await writeFile(join(built.out, 'client', 'a.js'), 'other bytes, same URL');
    expect(await buildFingerprint(source)).toBe(base);
    expect(await buildFingerprint({ ...source, base: '/docs/' })).not.toBe(base);

    await mkdir(join(built.out, 'server', 'chunks'), { recursive: true });
    await writeFile(join(built.out, 'server', 'chunks', 'page.mjs'), 'export {}');
    const withChunk = await buildFingerprint(source);
    expect(withChunk).not.toBe(base);

    await writeFile(join(built.out, 'client', '.vite', 'manifest.json'), '{"a":{"file":"a-2.js"}}');
    const withManifest = await buildFingerprint(source);
    expect(withManifest).not.toBe(withChunk);

    await writeFile(join(built.root, 'package-lock.json'), '{}');
    expect(await buildFingerprint(source)).not.toBe(withManifest);

    // No server folder and no manifest still give a fingerprint: such a build has nothing to reuse anyway.
    expect(await buildFingerprint({ ...source, server: join(built.root, 'none'), client: join(built.root, 'none') })).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('filesHash and isInside', () => {
  it('hashes files by path and content, in any order', () => {
    const a = { file: 'llms.txt', body: 'a' };
    const b = { file: 'llms-full.txt', body: new TextEncoder().encode('b') };
    expect(filesHash([a, b])).toBe(filesHash([b, a]));
    expect(filesHash([a, b])).not.toBe(filesHash([a, { ...b, body: 'c' }]));
    expect(filesHash([a])).not.toBe(filesHash([{ file: 'other.txt', body: 'a' }]));
    expect(filesHash([])).toMatch(/^[0-9a-f]{64}$/);
  });

  it('tells a folder inside another from one beside or above it', () => {
    expect(isInside('/site/dist/client', '/site/dist/client')).toBe(true);
    expect(isInside('/site/dist/client/.cache/x', '/site/dist/client')).toBe(true);
    expect(isInside('/site/dist/.tupik-cache', '/site/dist/client')).toBe(false);
    expect(isInside('/site/dist/client-cache', '/site/dist/client')).toBe(false);
    expect(isInside('/site/dist', '/site/dist/client')).toBe(false);
    expect(isInside('/other', '/site/dist/client')).toBe(false);
  });
});
