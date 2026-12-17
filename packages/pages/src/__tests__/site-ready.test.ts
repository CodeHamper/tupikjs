import { h } from 'preact';
import { describe, expect, it } from 'vitest';
import { createApp, createModule, type StandardSchemaV1 } from '@tupik/core';
import { createPages, defineLayout, definePage } from '../index.js';
import { renderNotFound, renderStatic } from '../prerender.js';
import { clearPrerender, collectPrerenderPaths, hasNotFoundPage } from '../prerender-registry.js';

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

describe('page head', () => {
  it('renders description, canonical, alternates, meta and page styles, escaped', async () => {
    const page = definePage({
      access: 'public',
      head: {
        description: 'A <b>&"',
        canonical: 'https://example.com/a?b=1&c=2',
        alternates: [{ hreflang: 'pt-BR', href: 'https://example.com/pt?x=1&y=2' }],
        meta: [
          { name: 'og:title', content: 'T<&' },
          { property: 'og:type', content: 'article' },
        ],
        styles: ['/page.css?a=1&b=2'],
      },
      component: () => h('p', null, 'x'),
    });
    const app = createApp().register(
      createPages({ pages: { '/pages/index.tsx': page }, assets: { styles: ['/global.css'] } }),
    );

    const body = await (await app.fetch(html('/'))).text();

    expect(body).toContain('<meta name="description" content="A &#60;b&#62;&#38;&#34;">');
    expect(body).toContain('<link rel="canonical" href="https://example.com/a?b=1&#38;c=2">');
    expect(body).toContain('<link rel="alternate" hreflang="pt-BR" href="https://example.com/pt?x=1&#38;y=2">');
    expect(body).toContain('<meta name="og:title" content="T&#60;&#38;">');
    expect(body).toContain('<meta property="og:type" content="article">');
    const global = body.indexOf('<link rel="stylesheet" href="/global.css">');
    const own = body.indexOf('<link rel="stylesheet" href="/page.css?a=1&#38;b=2">');
    expect(global).toBeGreaterThan(-1);
    expect(own).toBeGreaterThan(global);
  });

  it('sets <html> attributes and lets a page lang win over the global one', async () => {
    const page = definePage({
      access: 'public',
      head: { htmlAttrs: { lang: 'pt-BR', 'data-theme': 'dark' } },
      component: () => h('p', null, 'x'),
    });
    const app = createApp().register(createPages({ pages: { '/pages/index.tsx': page }, lang: 'en' }));

    const body = await (await app.fetch(html('/'))).text();

    expect(body).toContain('<html lang="pt-BR" data-theme="dark">');
  });

  it('rejects an invalid <html> attribute name in definePage', () => {
    expect(() =>
      definePage({
        access: 'public',
        head: { htmlAttrs: { 'data-Bad': 'x' } },
        component: () => null,
      }),
    ).toThrow(/invalid <html> attribute name/);
  });

  it('validates the rest of the head shape in definePage', () => {
    expect(() => definePage({ access: 'public', head: { styles: 'x' } as never, component: () => null })).toThrow(/styles/);
    expect(() => definePage({ access: 'public', head: { alternates: [{ hreflang: 'pt' }] } as never, component: () => null })).toThrow(/alternate/);
    expect(() => definePage({ access: 'public', head: { meta: [{ content: 'x' }] } as never, component: () => null })).toThrow(/meta tag/);
    expect(() => definePage({ access: 'public', head: { htmlAttrs: { 'data-x': 1 } } as never, component: () => null })).toThrow(/must be a string/);
  });

  it('resolves a head function from the cut props', async () => {
    const page = definePage({
      access: 'public',
      props: objectSchema({ name: { type: 'string' } }),
      load: () => ({ name: 'Ada', hidden: 'not exposed' }),
      head: (props) => ({
        description: `Hello ${String(props['name'])}`,
        canonical: `https://example.com/users/${String(props['name'])}`,
      }),
      component: () => h('p', null, 'x'),
    });
    const app = createApp().register(createPages({ pages: { '/pages/user.tsx': page } }));

    const body = await (await app.fetch(html('/user'))).text();

    expect(body).toContain('<meta name="description" content="Hello Ada">');
    expect(body).toContain('<link rel="canonical" href="https://example.com/users/Ada">');
    expect(body).not.toContain('not exposed');
  });
});

describe('layout page context', () => {
  it('passes the title, path, params and cut props to every layout', async () => {
    const Layout = defineLayout(({ children, page }) =>
      h(
        'main',
        {
          'data-title': page.title,
          'data-path': page.path,
          'data-params': JSON.stringify(page.params),
          'data-props': JSON.stringify(page.props),
        },
        children,
      ),
    );
    const page = definePage({
      access: 'public',
      props: objectSchema({ name: { type: 'string' } }),
      load: () => ({ name: 'Ada', hidden: 'not exposed' }),
      title: (props) => `Hello ${String(props['name'])}`,
      component: () => h('p', null, 'body'),
    });
    const app = createApp().register(
      createPages({
        pages: {
          '/pages/_layout.tsx': { default: Layout },
          '/pages/users/[id].tsx': { default: page },
        },
      }),
    );

    const body = await (await app.fetch(html('/users/7'))).text();

    expect(body).toContain('data-title="Hello Ada"');
    expect(body).toContain('data-path="/users/7"');
    expect(body).toContain('data-params="{&quot;id&quot;:&quot;7&quot;}"');
    expect(body).toContain('data-props="{&quot;name&quot;:&quot;Ada&quot;}"');
    expect(body).not.toContain('not exposed');
  });
});

describe('static files', () => {
  const png = new Uint8Array([137, 80, 78, 71]);
  const fetch = async (request: Request): Promise<Response> => {
    const path = new URL(request.url).pathname;
    if (path === '/og/home.png') return new Response(png, { headers: { 'content-type': 'image/png' } });
    if (path === '/llms.txt') return new Response('hello\n', { headers: { 'content-type': 'text/plain; charset=utf-8' } });
    if (path === '/docs/x.md') return new Response('# x', { headers: { 'content-type': 'text/markdown' } });
    if (path === '/about') return new Response('<h1>About</h1>', { headers: { 'content-type': 'text/html; charset=utf-8' } });
    if (path === '/feed') return new Response('feed', { headers: { 'content-type': 'text/plain' } });
    return new Response('missing', { status: 404, headers: { 'content-type': 'text/html' } });
  };

  it('writes assets as bytes at their own path and keeps HTML under index.html', async () => {
    const files = await renderStatic(fetch, ['/og/home.png', '/llms.txt', '/docs/x.md', '/about']);

    expect(files.map((file) => ({ path: file.path, file: file.file, contentType: file.contentType }))).toEqual([
      { path: '/og/home.png', file: 'og/home.png', contentType: 'image/png' },
      { path: '/llms.txt', file: 'llms.txt', contentType: 'text/plain; charset=utf-8' },
      { path: '/docs/x.md', file: 'docs/x.md', contentType: 'text/markdown' },
      { path: '/about', file: 'about/index.html', contentType: 'text/html; charset=utf-8' },
    ]);
    const text = new TextDecoder();
    expect(files[0]?.body).toEqual(png);
    expect(text.decode(files[1]?.body as Uint8Array)).toBe('hello\n');
    expect(files[3]?.body).toBe('<h1>About</h1>');
  });

  it('writes a non-HTML response at a path without extension as a file (_headers style)', async () => {
    const files = await renderStatic(fetch, ['/feed']);

    expect(files).toHaveLength(1);
    expect(files[0]?.path).toBe('/feed');
    expect(files[0]?.file).toBe('feed');
    expect(files[0]?.contentType).toBe('text/plain');
    expect(new TextDecoder().decode(files[0]?.body as Uint8Array)).toBe('feed');
  });

  it('falls back to octet-stream for an asset without a content type', async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    const files = await renderStatic(async () => new Response(bytes), ['/blob.bin']);

    expect(files[0]?.contentType).toBe('application/octet-stream');
    expect(files[0]?.body).toEqual(bytes);
  });
});

describe('static paths', () => {
  it('collects paths from createPages and renders them through app routes', async () => {
    clearPrerender();
    const page = definePage({ access: 'public', component: () => h('p', null, 'x') });
    const pages = createPages({
      pages: { '/pages/index.tsx': page },
      staticPaths: async () => ['/llms.txt'],
    });
    const app = createApp()
      .register(pages)
      .register(createModule().access('public').get('/llms.txt', { handler: () => new Response('hello') }));

    expect(await collectPrerenderPaths()).toEqual(['/llms.txt']);
    const files = await renderStatic((request) => app.fetch(request), await collectPrerenderPaths());
    expect(files[0]?.file).toBe('llms.txt');
    expect(new TextDecoder().decode(files[0]?.body as Uint8Array)).toBe('hello');
  });
});

describe('404 page', () => {
  it('renders the _404 page as 404.html', async () => {
    clearPrerender();
    const lost = definePage({ access: 'public', component: () => h('h1', null, 'lost') });
    const home = definePage({ access: 'public', component: () => h('p', null, 'home') });
    const pages = createPages({
      pages: { '/pages/_404.tsx': { default: lost }, '/pages/index.tsx': { default: home } },
    });
    const app = createApp().register(pages).notFound(pages.notFound);

    expect(hasNotFoundPage()).toBe(true);
    const file = await renderNotFound((request) => app.fetch(request));
    expect(file.path).toBe('/404.html');
    expect(file.file).toBe('404.html');
    expect(file.contentType).toContain('text/html');
    expect(file.body).toContain('lost');
  });
});
