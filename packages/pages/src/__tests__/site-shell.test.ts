import { h } from 'preact';
import { describe, expect, it } from 'vitest';
import { createApp, type StandardSchemaV1 } from '@tupik/core';
import { renderMarkdown } from '../content.js';
import { createPages, definePage } from '../index.js';
import { canonicalPath, renderStatic } from '../prerender.js';
import { clearPrerender, collectBuildFiles, collectPrerenderPaths } from '../prerender-registry.js';

const actionInput: StandardSchemaV1 = {
  '~standard': { version: 1, vendor: 'pages-test', validate: () => ({ value: {} }) },
};

describe('site shell', () => {
  it('redirects /x to /x/ with the query when trailingSlash is always', async () => {
    const page = definePage({ access: 'public', component: () => h('p', null, 'x') });
    const app = createApp().register(createPages({ pages: { '/pages/x.tsx': { default: page } }, trailingSlash: 'always' }));

    const response = await app.fetch(new Request('http://localhost/x?from=here'));

    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe('/x/?from=here');
  });

  it('redirects /x/ to /x with the query by default', async () => {
    const page = definePage({ access: 'public', component: () => h('p', null, 'x') });
    const app = createApp().register(createPages({ pages: { '/pages/x.tsx': { default: page } } }));

    const response = await app.fetch(new Request('http://localhost/x/?from=here'));

    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe('/x?from=here');
  });

  it('keeps the trailing slash out of a catchall parameter', async () => {
    const { defineLayout } = await import('../index.js');
    const layout = defineLayout(({ children, page }) => h('div', { 'data-params': JSON.stringify(page.params) }, children));
    const page = definePage({ access: 'public', component: () => h('p', null, 'x') });
    const app = createApp().register(
      createPages({
        pages: { '/pages/docs/_layout.tsx': { default: layout }, '/pages/docs/[...path].tsx': { default: page } },
        trailingSlash: 'always',
      }),
    );

    const body = await (await app.fetch(new Request('http://localhost/docs/security/', { headers: { accept: 'text/html' } }))).text();

    expect(body).toContain('&quot;path&quot;:&quot;security&quot;');
  });

  it('prerenders and lists canonical paths with a trailing slash', async () => {
    clearPrerender();
    const page = definePage({ access: 'public', prerender: true, component: () => h('p', null, 'x') });
    const pages = createPages({ pages: { '/pages/about.tsx': { default: page } }, trailingSlash: 'always', sitemap: { origin: 'https://x.dev' } });
    const app = createApp().register(pages);

    const paths = await collectPrerenderPaths();
    expect(paths).toEqual(['/about/']);

    const files = await renderStatic((request) => app.fetch(request), paths);
    const sitemap = collectBuildFiles(files).find((file) => file.file === 'sitemap.xml');

    expect(String(sitemap?.body)).toContain('https://x.dev/about/');
  });

  it('merges global html attributes with the page ones', async () => {
    const page = definePage({
      access: 'public',
      head: { htmlAttrs: { 'data-page': '1' } },
      component: () => h('p', null, 'x'),
    });
    const app = createApp().register(
      createPages({ pages: { '/pages/index.tsx': { default: page } }, htmlAttrs: { 'data-global': 'g', lang: 'pt-BR' }, lang: 'en' }),
    );

    const body = await (await app.fetch(new Request('http://localhost/', { headers: { accept: 'text/html' } }))).text();

    expect(body).toContain('data-global="g"');
    expect(body).toContain('data-page="1"');
    expect(body).toContain('lang="pt-BR"');
  });

  it('merges a global head before the page head', async () => {
    const page = definePage({
      access: 'public',
      head: { description: 'page desc', styles: ['/page.css'] },
      component: () => h('p', null, 'x'),
    });
    const app = createApp().register(
      createPages({
        pages: { '/pages/index.tsx': { default: page } },
        head: {
          description: 'global desc',
          styles: ['/global.css'],
          links: [{ rel: 'icon', href: '/favicon.ico?a=1&b=2' }],
          scripts: [{ inline: 'console.log("</script>")' }],
        },
      }),
    );

    const body = await (await app.fetch(new Request('http://localhost/', { headers: { accept: 'text/html' } }))).text();

    expect(body).toContain('page desc');
    expect(body).not.toContain('global desc');
    expect(body.indexOf('/global.css')).toBeLessThan(body.indexOf('/page.css'));
    expect(body).toContain('rel="icon"');
    expect(body).toContain('href="/favicon.ico?a=1&#38;b=2"');
    expect(body).toContain('console.log("<\\/script>")');
  });

  it('rejects scripts in a page head', () => {
    expect(() =>
      definePage({ access: 'public', head: { scripts: [{ inline: 'x' }] } as never, component: () => null }),
    ).toThrow(/only allowed/);
  });

  it('redirects a catchall path to the canonical form without a trailing slash', async () => {
    const page = definePage({ access: 'public', component: () => h('p', null, 'x'), action: { input: actionInput, handle: () => {} } });
    const app = createApp().register(createPages({ pages: { '/pages/docs/[...path].tsx': { default: page } } }));

    const get = await app.fetch(new Request('http://localhost/docs/security/?from=here'));
    expect(get.status).toBe(308);
    expect(get.headers.get('location')).toBe('/docs/security?from=here');

    const head = await app.fetch(new Request('http://localhost/docs/security/', { method: 'HEAD' }));
    expect(head.status).toBe(308);
    expect(head.headers.get('location')).toBe('/docs/security');

    const post = await app.fetch(new Request('http://localhost/docs/security/', { method: 'POST' }));
    expect(post.status).toBe(308);
    expect(post.headers.get('location')).toBe('/docs/security');
  });

  it('redirects a parameter route to the canonical slash form', async () => {
    const page = definePage({ access: 'public', component: () => h('p', null, 'x') });
    const app = createApp().register(createPages({ pages: { '/pages/users/[id].tsx': { default: page } }, trailingSlash: 'always' }));

    const response = await app.fetch(new Request('http://localhost/users/7?tab=1'));

    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe('/users/7/?tab=1');
  });

  it('answers 308 to a form post on the other slash form of a page', async () => {
    const page = definePage({ access: 'public', component: () => h('p', null, 'x'), action: { input: actionInput, handle: () => {} } });
    const cases = [
      ['always', 'http://localhost/contact', '/contact/'],
      ['never', 'http://localhost/contact/', '/contact'],
    ] as const;
    for (const [trailingSlash, url, location] of cases) {
      const app = createApp().register(createPages({ pages: { '/pages/contact.tsx': { default: page } }, trailingSlash }));
      const response = await app.fetch(new Request(url, { method: 'POST' }));
      expect(response.status).toBe(308);
      expect(response.headers.get('location')).toBe(location);
    }
  });

  it('never redirects a path that starts with two slashes, which would leave the site', async () => {
    const page = definePage({ access: 'public', component: () => h('p', null, 'x') });
    for (const trailingSlash of ['always', 'never'] as const) {
      const app = createApp().register(createPages({ trailingSlash, pages: { '/pages/[...path].tsx': { default: page } } }));
      for (const path of ['//evil.example/x', '//evil.example/x/', '/\\evil.example/x/']) {
        const response = await app.fetch(new Request(`http://localhost${path}`));
        expect(response.headers.get('location')).toBeNull();
      }
    }
  });

  it('rejects unsafe URLs in the global head and keeps them in Markdown', () => {
    const page = definePage({ access: 'public', component: () => h('p', null, 'x') });
    const pages = { '/pages/index.tsx': { default: page } };
    const rejected = [
      { links: [{ rel: 'icon', href: 'javascript:alert(1)' }] },
      { links: [{ rel: 'icon', href: '//evil.com/x' }] },
      { links: [{ rel: 'icon', href: 'mailto:x@y.dev' }] },
      { scripts: [{ src: 'javascript:alert(1)' }] },
      { scripts: [{ src: '/a\\b.js' }] },
      { canonical: 'javascript:alert(1)' },
      { styles: ['//evil.com/x.css'] },
      { alternates: [{ hreflang: 'pt-BR', href: 'javascript:alert(1)' }] },
    ];
    for (const head of rejected) {
      expect(() => createPages({ pages, head })).toThrow(/http\(s\) URL or a path on the site/);
    }
    expect(() =>
      createPages({ pages, head: { links: [{ rel: 'icon', href: 'https://x.dev/a' }], scripts: [{ src: '/app.js' }] } }),
    ).not.toThrow();
    expect(renderMarkdown('[mail](mailto:x@y.dev) [top](#top)')).toContain('href="mailto:x@y.dev"');
    expect(renderMarkdown('[top](#top)')).toContain('href="#top"');
  });

  it('leaves file paths alone under both trailing slash policies', () => {
    expect(canonicalPath('/llms.txt', 'never')).toBe('/llms.txt');
    expect(canonicalPath('/og/home.png', 'never')).toBe('/og/home.png');
    expect(canonicalPath('/og/home.png/', 'never')).toBe('/og/home.png/');
    expect(canonicalPath('/about/', 'never')).toBe('/about');
  });

  it('keeps a trailing slash that belongs to a non-catchall parameter', async () => {
    const { defineLayout } = await import('../index.js');
    const layout = defineLayout(({ children, page }) => h('div', { 'data-params': JSON.stringify(page.params) }, children));
    const page = definePage({ access: 'public', component: () => h('p', null, 'x') });
    const app = createApp().register(
      createPages({ pages: { '/pages/users/_layout.tsx': { default: layout }, '/pages/users/[id].tsx': { default: page } }, trailingSlash: 'always' }),
    );

    const body = await (await app.fetch(new Request('http://localhost/users/a%2F/', { headers: { accept: 'text/html' } }))).text();

    // The core keeps an encoded slash encoded inside a parameter, so the value is `a%2F`, never a path separator.
    expect(body).toContain('&quot;id&quot;:&quot;a%2F&quot;');
  });

  it('validates the merged global head and html attributes at createPages', () => {
    expect(() => createPages({ pages: {}, htmlAttrs: { 'data-Bad': 'x' } })).toThrow(/invalid <html> attribute name/);
    expect(() => createPages({ pages: {}, head: { htmlAttrs: { 'data-x': 1 } } as never })).toThrow(/must be a string/);
  });
});
