import { h } from 'preact';
import type { ComponentChildren } from 'preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { classify, createApp, type StandardSchemaV1 } from '@tupik/core';
import {
  createPages,
  defineLayout,
  definePage,
  fileOf,
  fillPattern,
  island,
  isLayout,
  navigationHead,
  notFound,
  prerenderPaths,
  renderStatic,
} from '../index.js';
import { describeAccess, overlayHtml } from '../overlay.js';

function objectSchema(properties: Record<string, unknown>): StandardSchemaV1<unknown, Record<string, unknown>> {
  return {
    '~standard': {
      version: 1,
      vendor: 'pages-test',
      validate: (value) => ({ value: value as Record<string, unknown> }),
      jsonSchema: { output: () => ({ type: 'object', properties }) },
    } as StandardSchemaV1<unknown, Record<string, unknown>>['~standard'],
  };
}

const html = (path: string) => new Request('http://localhost' + path, { headers: { accept: 'text/html' } });
const wrap = (tag: string) => defineLayout(({ children }: { children?: ComponentChildren }) => h(tag, null, children));

afterEach(() => vi.restoreAllMocks());

describe('layouts', () => {
  it('wraps pages in the layouts of their folders, outermost first, and ignores plain _layout files', async () => {
    const page = definePage({ access: 'public', component: () => h('p', null, 'hi') });
    const app = createApp().register(
      createPages({
        pages: {
          '/pages/_layout.tsx': { default: wrap('main') },
          '/pages/(docs)/docs/_layout.tsx': { default: wrap('article') },
          '/pages/blog/_layout.tsx': { Layout: () => null },
          '/pages/docs/intro.tsx': { default: page },
          '/pages/(docs)/docs/guide.tsx': { default: page },
          '/pages/blog/post.tsx': { default: page },
        },
      }),
    );
    expect(await (await app.fetch(html('/docs/intro'))).text()).toContain('<main><p>hi</p></main>');
    expect(await (await app.fetch(html('/docs/guide'))).text()).toContain('<main><article><p>hi</p></article></main>');
    expect(await (await app.fetch(html('/blog/post'))).text()).toContain('<main><p>hi</p></main>');
    expect(isLayout(wrap('div'))).toBe(true);
    expect(isLayout(() => null)).toBe(false);
    expect(() => defineLayout(null as never)).toThrow(/component/);
  });
});

describe('error pages', () => {
  const missing = definePage({ access: 'public', component: () => h('h1', null, 'Lost') });
  const broken = definePage({ access: 'public', component: () => h('h1', null, 'Broken') });
  const pages = {
    '/pages/_layout.tsx': { default: wrap('main') },
    '/pages/_404.tsx': { default: missing },
    '/pages/_500.tsx': { default: broken },
    '/pages/gone.tsx': { default: definePage({ access: 'public', props: objectSchema({}), load: () => notFound(), component: () => null }) },
    '/pages/boom.tsx': {
      default: definePage({
        access: 'public',
        props: objectSchema({}),
        load: () => {
          throw new Error('db down');
        },
        component: () => null,
      }),
    },
  };

  it('renders _404 for notFound() and unmatched browser requests, JSON for the rest', async () => {
    const module = createPages({ pages });
    const app = createApp().register(module).notFound(module.notFound);
    const gone = await app.fetch(html('/gone'));
    expect(gone.status).toBe(404);
    expect(await gone.text()).toContain('<main><h1>Lost</h1></main>');
    const unmatched = await app.fetch(html('/nowhere'));
    expect(unmatched.status).toBe(404);
    expect(await unmatched.text()).toContain('Lost');
    const api = await app.fetch(new Request('http://localhost/nowhere'));
    expect(api.status).toBe(404);
    expect(await api.json()).toEqual({ code: 'NOT_FOUND', message: 'Route not found' });
    expect((await app.fetch(new Request('http://localhost/gone'))).status).toBe(404);
  });

  it('renders _500 for a thrown error and logs it, without the message', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const app = createApp().register(createPages({ pages }));
    const response = await app.fetch(html('/boom'));
    expect(response.status).toBe(500);
    const body = await response.text();
    expect(body).toContain('Broken');
    expect(body).not.toContain('db down');
    expect(error).toHaveBeenCalled();
    expect((await app.fetch(new Request('http://localhost/boom'))).status).toBe(500);
  });

  it('answers a plain 404 without a _404 page and refuses error pages with data', async () => {
    const app = createApp().register(createPages({ pages: { '/pages/gone.tsx': pages['/pages/gone.tsx'] } }));
    expect((await app.fetch(html('/gone'))).status).toBe(404);
    const withData = definePage({ access: 'public', props: objectSchema({}), load: () => ({}), component: () => null });
    expect(() => createPages({ pages: { '/pages/_404.tsx': withData } })).toThrow(/cannot load data/);
    expect(() => createPages({ pages: { '/pages/_500.tsx': {} } })).toThrow(/definePage/);
  });
});

describe('dev overlay', () => {
  const props = classify(objectSchema({ name: { type: 'string' }, email: { type: 'string' } }), { email: 'pii' });
  const page = definePage({ access: 'public', props, load: () => ({ name: 'Ana', email: 'a@b.c', extra: 1 }), component: () => h('p', null, 'x') });

  it('shows access, props with their class and the cut fields in dev or when asked', async () => {
    const dev = createApp().register(createPages({ pages: { '/pages/me.tsx': page }, dev: true }));
    const body = await (await dev.fetch(html('/me'))).text();
    expect(body).toContain('data-tupik-overlay');
    expect(body).toContain('<code>email</code> <b>pii</b>');
    expect(body).toMatch(/cut<\/dt><dd[^>]*><ul[^>]*><li><code>extra<\/code>/);
    const prod = createApp().register(createPages({ pages: { '/pages/me.tsx': page } }));
    expect(await (await prod.fetch(html('/me'))).text()).not.toContain('data-tupik-overlay');
    const off = createApp().register(createPages({ pages: { '/pages/me.tsx': page }, dev: true, overlay: false }));
    expect(await (await off.fetch(html('/me'))).text()).not.toContain('data-tupik-overlay');
    const on = createApp().register(createPages({ pages: { '/pages/me.tsx': page }, overlay: true }));
    expect(await (await on.fetch(html('/me'))).text()).toContain('data-tupik-overlay');
  });

  it('describes access rules and escapes names', () => {
    expect(describeAccess('authenticated')).toBe('authenticated');
    expect(describeAccess(() => true)).toBe('policy (custom function)');
    expect(describeAccess({ auth: 'optional', check: () => true })).toBe('auth: optional · custom check');
    expect(describeAccess({ owner: () => 'u1' })).toBe('auth: required · owner check');
    expect(describeAccess(7)).toBe('custom');
    const out = overlayHtml({ file: '<x>', access: 'public', actionAccess: 'authenticated', classes: {}, kept: [], cut: [] });
    expect(out).toContain('&#60;x&#62;');
    expect(out).toContain('form post');
    expect(out).toContain('none');
    expect(out).toContain('nothing');
  });
});

describe('navigation', () => {
  it('adds view transitions and speculation rules to the head', async () => {
    expect(navigationHead({})).toBe('');
    expect(navigationHead({ viewTransitions: true })).toContain('@view-transition{navigation:auto}');
    expect(navigationHead({ prefetch: 'hover' })).toContain('"eagerness":"moderate"');
    expect(navigationHead({ prefetch: 'eager' })).toContain('"eagerness":"eager"');
    expect(navigationHead({ prefetch: false })).toBe('');
    const page = definePage({ access: 'public', component: () => null });
    const app = createApp().register(createPages({ pages: { '/pages/index.tsx': page }, viewTransitions: true, prefetch: 'hover' }));
    const body = await (await app.fetch(html('/'))).text();
    expect(body).toContain('<script type="speculationrules">');
    expect(body).toContain('data-no-prefetch');
  });
});

describe('island hydration strategies', () => {
  it('writes the strategy next to the island and checks the options', async () => {
    const Visible = island('Visible', () => h('b', null, 'v'), { hydrate: 'visible' });
    const Narrow = island('Narrow', () => null, { hydrate: 'media', media: '(max-width: 40rem)' });
    const Now = island('Now', () => null);
    const page = definePage({ access: 'public', component: () => h('div', null, h(Visible, {}), h(Narrow, {}), h(Now, {})) });
    const app = createApp().register(createPages({ pages: { '/pages/index.tsx': page } }));
    const body = await (await app.fetch(html('/'))).text();
    expect(body).toContain('data-island="Visible" data-props="{}" data-hydrate="visible"');
    expect(body).toContain('data-hydrate="media" data-media="(max-width: 40rem)"');
    expect(body).toMatch(/data-island="Now" data-props="\{\}">/);
    expect(() => island('Bad', () => null, { hydrate: 'later' as never })).toThrow(/hydrate must be/);
    expect(() => island('Bad', () => null, { hydrate: 'media' })).toThrow(/media query/);
  });
});

describe('prerender', () => {
  it('lists the paths of static and dynamic pages', async () => {
    const paths = await prerenderPaths([
      { pattern: '/', prerender: true },
      { pattern: '/skip', prerender: false },
      { pattern: '/users/:id', prerender: async () => [{ id: '1' }, { id: 'a b' }] },
      { pattern: '/docs/*path', prerender: () => [{ path: 'guide/start' }] },
      { pattern: '/docs/:slug', urlPattern: '/docs/:slug.md', prerender: () => [{ slug: 'hello' }] },
      { pattern: '/og/:id', urlPattern: '/og-:id.png', prerender: () => [{ id: 'home' }] },
    ]);
    expect(paths).toEqual(['/', '/users/1', '/users/a%20b', '/docs/guide/start', '/docs/hello.md', '/og-home.png']);
    await expect(prerenderPaths([{ pattern: '/users/:id', prerender: true }])).rejects.toThrow(/has parameters/);
    await expect(
      prerenderPaths([{ pattern: '/docs/:slug', urlPattern: '/docs/:slug.md', prerender: true }]),
    ).rejects.toThrow(/has parameters/);
    expect(() => fillPattern('/users/:id', {})).toThrow(/missing "id"/);
  });

  it('refuses dot parameters before building a path', async () => {
    expect(() => fillPattern('/users/:id', { id: '.' })).toThrow(/refuses "id"/);
    expect(() => fillPattern('/users/:id', { id: '..' })).toThrow(/refuses "id"/);
    expect(() => fillPattern('/docs/:slug.md', { slug: '..' })).toThrow(/refuses "slug"/);
    await expect(prerenderPaths([{ pattern: '/users/:id', prerender: () => [{ id: '..' }] }])).rejects.toThrow(
      /refuses/,
    );
  });

  it('validates a path before fetching it', async () => {
    const fetch = vi.fn(() => new Response('<p>x</p>', { headers: { 'content-type': 'text/html; charset=utf-8' } }));

    await expect(renderStatic(fetch, ['/..'])).rejects.toThrow(/refusing/);
    await expect(renderStatic(fetch, ['/a/../b'])).rejects.toThrow(/refusing/);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('maps paths to files and refuses traversal', () => {
    expect(fileOf('/')).toBe('index.html');
    expect(fileOf('/about/')).toBe('about/index.html');
    expect(() => fileOf('/a/../b')).toThrow(/refusing/);
    expect(() => fileOf('/a\\..\\b')).toThrow(/refusing/);
    expect(() => fileOf('/og/home.png?v=1')).toThrow(/refusing/);
    expect(() => fileOf('/docs#top')).toThrow(/refusing/);
  });

  it('maps paths to files in the file layout, where the root stays index.html', () => {
    expect(fileOf('/', 'file')).toBe('index.html');
    expect(fileOf('/about', 'file')).toBe('about.html');
    expect(fileOf('/docs/intro', 'file')).toBe('docs/intro.html');
    expect(fileOf('/about', 'directory')).toBe('about/index.html');
  });

  it('refuses the file layout with trailingSlash always, and accepts it with never', () => {
    expect(() => createPages({ pages: {}, htmlFiles: 'file', trailingSlash: 'always' })).toThrow(/needs trailingSlash "never"/);
    expect(() => createPages({ pages: {}, htmlFiles: 'file' })).not.toThrow();
  });

  it('writes a prerendered page as about.html in the file layout', async () => {
    const page = definePage({ access: 'public', prerender: true, component: () => h('h1', null, 'About') });
    const app = createApp().register(createPages({ pages: { '/pages/about.tsx': page }, htmlFiles: 'file' }));
    const [file] = await renderStatic((request) => app.fetch(request), ['/about'], undefined, 'file');
    expect(file?.file).toBe('about.html');
  });

  it('renders HTML pages and fails on anything else', async () => {
    const page = definePage({ access: 'public', prerender: true, component: () => h('h1', null, 'About') });
    const app = createApp().register(createPages({ pages: { '/pages/about.tsx': page } }));
    const [file] = await renderStatic((request) => app.fetch(request), ['/about']);
    expect(file?.file).toBe('about/index.html');
    expect(file?.body).toContain('<h1>About</h1>');
    await expect(renderStatic((request) => app.fetch(request), ['/missing'])).rejects.toThrow(/answered 404/);
  });

  it('only allows public pages', () => {
    expect(() => definePage({ access: 'authenticated', prerender: true, component: () => null })).toThrow(/public page/);
  });
});
