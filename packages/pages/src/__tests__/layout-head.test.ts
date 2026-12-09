import { h } from 'preact';
import type { ComponentChildren } from 'preact';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '@tupik/core';
import { createPages, defineLayout, definePage } from '../index.js';
import { layoutHead } from '../page.js';
import { mergePageHeads } from '../render.js';

const html = (path: string) => new Request('http://localhost' + path, { headers: { accept: 'text/html' } });
const box = (tag: string) => ({ children }: { children?: ComponentChildren }) => h(tag, null, children);

describe('layout head', () => {
  it('merges global, outer, inner and page heads in order with the page winning', async () => {
    const root = defineLayout(box('main'), {
      head: (page) => ({
        description: 'root desc',
        styles: [`/root${page.path}.css`],
        meta: [{ name: 'x', content: 'root' }],
        htmlAttrs: { 'data-root': '1' },
      }),
    });
    const nested = defineLayout(box('article'), {
      head: (page) => ({
        styles: [`/nested${page.path}.css`, '/shared.css'],
        links: [{ rel: 'preload', href: '/shared.css', as: 'style' }],
        meta: [{ name: 'x', content: 'nested' }],
      }),
    });
    const page = definePage({
      access: 'public',
      title: 'About',
      head: {
        description: 'page desc',
        canonical: '/docs/about',
        styles: ['/page.css', '/shared.css', '/root/docs/about.css'],
        links: [{ rel: 'icon', href: '/favicon.ico' }],
        meta: [{ name: 'x', content: 'page' }],
        htmlAttrs: { lang: 'en-GB', 'data-page': '1' },
      },
      component: () => h('p', null, 'about'),
    });
    const app = createApp().register(
      createPages({
        pages: {
          '/pages/_layout.tsx': { default: root },
          '/pages/docs/_layout.tsx': { default: nested },
          '/pages/docs/about.tsx': { default: page },
        },
        head: {
          description: 'global desc',
          styles: ['/global.css'],
          links: [
            { rel: 'icon', href: '/favicon.ico' },
            { rel: 'icon', href: '/global.ico' },
          ],
          meta: [{ name: 'x', content: 'global' }],
          htmlAttrs: { 'data-global': '1' },
        },
      }),
    );

    const body = await (await app.fetch(html('/docs/about'))).text();
    const at = (value: string) => body.indexOf(value);
    expect(at('<link rel="stylesheet" href="/global.css">')).toBeLessThan(
      at('<link rel="stylesheet" href="/root/docs/about.css">'),
    );
    expect(at('<link rel="stylesheet" href="/root/docs/about.css">')).toBeLessThan(
      at('<link rel="stylesheet" href="/nested/docs/about.css">'),
    );
    expect(at('<link rel="stylesheet" href="/nested/docs/about.css">')).toBeLessThan(
      at('<link rel="stylesheet" href="/page.css">'),
    );
    expect(body.match(/href="\/global\.css"/g)).toHaveLength(1);
    expect(body.match(/href="\/shared\.css"/g)).toHaveLength(2);
    expect(body.match(/href="\/favicon\.ico"/g)).toHaveLength(1);
    expect(body.match(/<meta name="x"/g)).toHaveLength(1);
    expect(body).toContain('<meta name="x" content="page">');
    expect(body).toContain('<meta name="description" content="page desc">');
    expect(body).toContain('<link rel="canonical" href="/docs/about">');
    expect(body).toContain('data-global="1"');
    expect(body).toContain('data-root="1"');
    expect(body).toContain('data-page="1"');
    expect(body).toContain('lang="en-GB"');
  });

  it('keeps defineLayout(Component) compatible and validates a static head immediately', () => {
    expect(layoutHead(defineLayout(box('div')), { title: 'x', path: '/x', params: {}, props: {} })).toBeUndefined();
    expect(() => defineLayout(box('div'), { head: { scripts: [{ inline: 'x' }] } as never })).toThrow(/scripts/);
    expect(() => defineLayout(box('div'), { head: { styles: ['javascript:alert(1)'] } })).toThrow(
      /http\(s\) URL or a path on the site/,
    );
    expect(() => defineLayout(box('div'), { head: { htmlAttrs: { 'data-Bad': 'x' } } })).toThrow(
      /invalid <html> attribute name/,
    );
  });

  it('validates a function head when it renders', () => {
    const layout = defineLayout(box('div'), { head: () => ({ scripts: [{ inline: 'x' }] }) as never });
    expect(() => layoutHead(layout, { title: 'x', path: '/x', params: {}, props: {} })).toThrow(/scripts/);
  });

  it('keys links by rel and href, so a later link with the same key replaces it in place', () => {
    const merged = mergePageHeads(
      {
        styles: ['/a.css', '/a.css'],
        links: [
          { rel: 'preload', href: '/a.css', as: 'style' },
          { rel: 'icon', href: '/icon.svg' },
        ],
      },
      {
        styles: ['/a.css'],
        links: [
          { rel: 'stylesheet', href: '/a.css' },
          { rel: 'icon', href: '/icon.svg', sizes: 'any' },
          { rel: 'icon', href: '/icon.svg' },
        ],
      },
    );

    expect(merged?.styles).toEqual(['/a.css']);
    expect(merged?.links).toEqual([
      { rel: 'preload', href: '/a.css', as: 'style' },
      { rel: 'icon', href: '/icon.svg' },
      { rel: 'stylesheet', href: '/a.css' },
    ]);
  });

  it('refuses event handler attributes wherever <html> attributes are declared', () => {
    expect(() =>
      definePage({ access: 'public', head: { htmlAttrs: { onload: 'alert(1)' } }, component: () => null }),
    ).toThrow(/event handler/);
    expect(() =>
      definePage({ access: 'public', head: { htmlAttrs: { onLoad: 'alert(1)' } }, component: () => null }),
    ).toThrow(/event handler/);
    expect(() => defineLayout(box('div'), { head: { htmlAttrs: { onmouseover: 'alert(1)' } } })).toThrow(
      /event handler/,
    );
    expect(() => createPages({ pages: {}, head: { htmlAttrs: { onfocus: 'alert(1)' } } })).toThrow(/event handler/);
    expect(() => createPages({ pages: {}, htmlAttrs: { onblur: 'alert(1)' } })).toThrow(/event handler/);
    const layout = defineLayout(box('div'), { head: () => ({ htmlAttrs: { onload: 'alert(1)' } }) });
    expect(() => layoutHead(layout, { title: 'x', path: '/x', params: {}, props: {} })).toThrow(/event handler/);
  });

  it('rejects an event handler from a page head function when the page renders', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const page = definePage({
      access: 'public',
      head: () => ({ htmlAttrs: { onload: 'alert(1)' } }),
      component: () => h('p', null, 'page'),
    });
    const app = createApp().register(createPages({ pages: { '/pages/index.tsx': { default: page } } }));

    expect((await app.fetch(html('/'))).status).toBe(500);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });
});
