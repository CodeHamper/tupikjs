import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '@tupik/core';
import { createPages, definePage } from '../index.js';
import { clearPrerender, collectBuildFiles } from '../prerender-registry.js';

beforeEach(() => clearPrerender());

describe('redirects at runtime', () => {
  it('answers GET and HEAD with a 308 to the destination', async () => {
    const pages = createPages({ pages: {}, redirects: { '/old': '/new', '/site': 'https://example.com/here' } });
    const app = createApp().register(pages);

    const get = await app.fetch(new Request('http://localhost/old'));
    expect(get.status).toBe(308);
    expect(get.headers.get('location')).toBe('/new');

    const head = await app.fetch(new Request('http://localhost/site', { method: 'HEAD' }));
    expect(head.status).toBe(308);
    expect(head.headers.get('location')).toBe('https://example.com/here');
  });

  it('rejects an origin or destination that is not a path or an https URL', () => {
    expect(() => createPages({ pages: {}, redirects: { old: '/new' } })).toThrow(/redirect origin/);
    expect(() => createPages({ pages: {}, redirects: { '//old': '/new' } })).toThrow(/redirect origin/);
    expect(() => createPages({ pages: {}, redirects: { '/old': 'new' } })).toThrow(/must point to a path/);
    expect(() => createPages({ pages: {}, redirects: { '/old': 'http://example.com' } })).toThrow(/must point to a path/);
    expect(() => createPages({ pages: {}, redirects: { '/old': '/\\evil.example' } })).toThrow(/must point to a path/);
    expect(() => createPages({ pages: {}, redirects: { '/a\\b': '/new' } })).toThrow(/redirect origin/);
    expect(() => createPages({ pages: {}, redirects: { '/old': '/new page' } })).toThrow(/must point to a path/);
  });

  it('rejects placeholders, query, fragment and dot segments in a path', () => {
    for (const from of ['/old/:id', '/old/*', '/old?x=1', '/old#top', '/a/../b', '/a/./b']) {
      expect(() => createPages({ pages: {}, redirects: { [from]: '/new' } })).toThrow(/redirect origin/);
    }
    for (const to of ['/new/:id', '/new/*', '/new?x=1', '/new#top', '/a/../b', '/a/./b']) {
      expect(() => createPages({ pages: {}, redirects: { '/old': to } })).toThrow(/must point to a path/);
    }
  });

  it('rejects a redirect to itself', () => {
    expect(() => createPages({ pages: {}, redirects: { '/loop': '/loop' } })).toThrow('pages: redirect "/loop" redirects to itself');
  });

  it('accepts only an absolute https URL with a host and no backslash', () => {
    for (const to of ['https:example.com', 'https:/\\evil.example/x', 'https://example.com\\@evil.example/', 'https://']) {
      expect(() => createPages({ pages: {}, redirects: { '/old': to } })).toThrow(/must point to a path/);
    }
    expect(() => createPages({ pages: {}, redirects: { '/old': 'https://example.com/here' } })).not.toThrow();
  });

  it('rejects a redirect whose origin is also a page', () => {
    const page = { default: definePage({ access: 'public', component: () => null }) };

    expect(() => createPages({ pages: { '/pages/about.tsx': page }, redirects: { '/about': '/new' } })).toThrow(
      'pages: redirect "/about" has the same path as the page /pages/about.tsx',
    );
  });
});

describe('_redirects', () => {
  it('registers one stable line per redirect for the static build', () => {
    createPages({ pages: {}, redirects: { '/b': '/x', '/a': 'https://a.dev/y' } });

    const files = collectBuildFiles([]);

    expect(files).toHaveLength(1);
    expect(files[0]).toMatchObject({ path: '/_redirects', file: '_redirects', contentType: 'text/plain; charset=utf-8' });
    expect(files[0]?.body).toBe('/a https://a.dev/y 308\n/b /x 308\n');
  });

  it('does not write a file when there is no redirect', () => {
    createPages({ pages: {}, redirects: {} });

    expect(collectBuildFiles([])).toEqual([]);
  });
});

describe('sitemap.xml', () => {
  it('lists prerendered pages only, escaped and in a stable order', () => {
    createPages({ pages: {}, sitemap: { origin: 'https://tupik.org' } });

    const files = collectBuildFiles([
      { path: '/b', file: 'b/index.html' },
      { path: '/', file: 'index.html' },
      { path: '/404.html', file: '404.html' },
      { path: '/llms.txt', file: 'llms.txt' },
      { path: '/manual.html', file: 'manual/index.html' },
      { path: '/a&b', file: 'a&b/index.html' },
      { path: '/about', file: 'about/index.html' },
      { path: '/pricing', file: 'pricing.html' },
    ]);
    const sitemap = files.find((file) => file.file === 'sitemap.xml');

    expect(sitemap).toMatchObject({ path: '/sitemap.xml', contentType: 'application/xml; charset=utf-8' });
    expect(sitemap?.body).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        '  <url><loc>https://tupik.org/</loc></url>',
        '  <url><loc>https://tupik.org/a&amp;b</loc></url>',
        '  <url><loc>https://tupik.org/about</loc></url>',
        '  <url><loc>https://tupik.org/b</loc></url>',
        '  <url><loc>https://tupik.org/pricing</loc></url>',
        '</urlset>',
        '',
      ].join('\n'),
    );
  });

  it('writes <lastmod> for the paths the callback dates, escaped, and leaves the others as they were', () => {
    const asked: string[] = [];
    createPages({
      pages: {},
      sitemap: {
        origin: 'https://tupik.org',
        lastmod: (path) => {
          asked.push(path);
          return path === '/b' ? '2026-12-01' : path === '/c' ? '2026-12-02T10:00:00+00:00' : path === '/d' ? '' : undefined;
        },
      },
    });

    const sitemap = collectBuildFiles([
      { path: '/b', file: 'b/index.html' },
      { path: '/', file: 'index.html' },
      { path: '/c', file: 'c/index.html' },
      { path: '/d', file: 'd/index.html' },
      { path: '/404.html', file: '404.html' },
    ]).find((file) => file.file === 'sitemap.xml');

    expect(asked).toEqual(['/', '/b', '/c', '/d']);
    expect(sitemap?.body).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        '  <url><loc>https://tupik.org/</loc></url>',
        '  <url><loc>https://tupik.org/b</loc><lastmod>2026-12-01</lastmod></url>',
        '  <url><loc>https://tupik.org/c</loc><lastmod>2026-12-02T10:00:00+00:00</lastmod></url>',
        '  <url><loc>https://tupik.org/d</loc></url>',
        '</urlset>',
        '',
      ].join('\n'),
    );
  });

  it('rejects a lastmod that is not a W3C date, naming the path', () => {
    createPages({ pages: {}, sitemap: { origin: 'https://tupik.org', lastmod: () => 'yesterday <b>' } });
    expect(() => collectBuildFiles([{ path: '/a', file: 'a/index.html' }])).toThrow(
      'pages: sitemap lastmod for "/a" must be a W3C date such as "2026-01-31" or "2026-01-31T12:00:00Z", got "yesterday <b>"',
    );

    createPages({ pages: {}, sitemap: { origin: 'https://tupik.org', lastmod: (() => new Date(0)) as unknown as () => string } });
    expect(() => collectBuildFiles([{ path: '/a', file: 'a/index.html' }])).toThrow('pages: sitemap lastmod for "/a" must be a W3C date');
  });

  it('leaves out the paths `exclude` returns true for, and never asks their lastmod', () => {
    const asked: string[] = [];
    createPages({
      pages: {},
      sitemap: { origin: 'https://tupik.org', exclude: (path) => path.startsWith('/drafts/') || path === '/thanks', lastmod: (path) => void asked.push(path) },
    });

    const sitemap = collectBuildFiles([
      { path: '/', file: 'index.html' },
      { path: '/thanks', file: 'thanks/index.html' },
      { path: '/drafts/a', file: 'drafts/a/index.html' },
      { path: '/blog', file: 'blog/index.html' },
    ]).find((file) => file.file === 'sitemap.xml');

    expect(sitemap?.body).toContain('<loc>https://tupik.org/</loc>');
    expect(sitemap?.body).toContain('<loc>https://tupik.org/blog</loc>');
    expect(sitemap?.body).not.toContain('thanks');
    expect(sitemap?.body).not.toContain('drafts');
    expect(asked).toEqual(['/', '/blog']);
  });

  it('checks the type of lastmod and exclude at startup', () => {
    expect(() => createPages({ pages: {}, sitemap: { origin: 'https://tupik.org', lastmod: '2026-01-01' as never } })).toThrow('pages: sitemap `lastmod` must be a function');
    expect(() => createPages({ pages: {}, sitemap: { origin: 'https://tupik.org', exclude: ['/a'] as never } })).toThrow('pages: sitemap `exclude` must be a function');
  });

  it('writes an empty urlset when no page was prerendered', () => {
    createPages({ pages: {}, sitemap: { origin: 'https://tupik.org' } });

    const sitemap = collectBuildFiles([]).find((file) => file.file === 'sitemap.xml');

    expect(sitemap?.body).toBe(
      [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        '</urlset>',
        '',
      ].join('\n'),
    );
  });

  it('validates the origin as an https origin without a path', () => {
    expect(() => createPages({ pages: {}, sitemap: { origin: 'http://tupik.org' } })).toThrow(/https:\/\/ origin/);
    expect(() => createPages({ pages: {}, sitemap: { origin: 'https://tupik.org/' } })).toThrow(/https:\/\/ origin/);
    expect(() => createPages({ pages: {}, sitemap: { origin: 'https://tupik.org/docs' } })).toThrow(/https:\/\/ origin/);
    expect(() => createPages({ pages: {}, sitemap: { origin: 'https://tupik.org/?q=1' } })).toThrow(/https:\/\/ origin/);
    expect(() => createPages({ pages: {}, sitemap: { origin: 'https://tupik.org/#top' } })).toThrow(/https:\/\/ origin/);
    expect(() => createPages({ pages: {}, sitemap: { origin: 'https://tupik org' } })).toThrow(/https:\/\/ origin/);
  });

  it('accepts a case-insensitive host and the default port', () => {
    expect(() => createPages({ pages: {}, sitemap: { origin: 'https://EXAMPLE.com' } })).not.toThrow();
    expect(() => createPages({ pages: {}, sitemap: { origin: 'https://example.com:443' } })).not.toThrow();
  });

  it('normalizes the origin and lists each path once', () => {
    createPages({ pages: {}, sitemap: { origin: 'https://EXAMPLE.com:443' } });

    const sitemap = collectBuildFiles([
      { path: '/b', file: 'b/index.html' },
      { path: '/a', file: 'a/index.html' },
      { path: '/a', file: 'a/index.html' },
    ]).find((file) => file.file === 'sitemap.xml');

    const body = sitemap?.body ?? '';
    const text = typeof body === 'string' ? body : new TextDecoder().decode(body);

    expect(text).toContain('  <url><loc>https://example.com/a</loc></url>\n  <url><loc>https://example.com/b</loc></url>');
    expect(text.match(/<loc>/g)).toHaveLength(2);
  });
});
