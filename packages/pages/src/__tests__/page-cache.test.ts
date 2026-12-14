import { h } from 'preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, type Access, type StandardSchemaV1 } from '@tupik/core';
import { createPages, definePage, notFound, type PageCache, type PagesOptions } from '../index.js';

type AnyAccess = Access<Record<string, unknown>, never, unknown>;

const props: StandardSchemaV1<unknown, { name: string }> = {
  '~standard': {
    version: 1,
    vendor: 'pages-test',
    validate: (value) => ({ value: value as { name: string } }),
    jsonSchema: { output: () => ({ type: 'object', properties: { name: { type: 'string' } } }) },
  } as StandardSchemaV1<unknown, { name: string }>['~standard'],
};

const input: StandardSchemaV1<unknown, { name: string }> = {
  '~standard': {
    version: 1,
    vendor: 'pages-test',
    validate: (value) =>
      (value as { name?: unknown }).name === 'ok' ? { value: value as { name: string } } : { issues: [{ message: 'bad', path: ['name'] }] },
  },
};

const Hello = () => h('p', null, 'hello');

function appOf(page: unknown, options: Partial<PagesOptions> = {}, signedIn = true) {
  const pages = createPages({ pages: { '/pages/about.tsx': { default: page } }, ...options });
  return createApp({ authenticate: () => (signedIn ? { id: 'u1' } : null) }).register(pages).notFound(pages.notFound);
}

const get = (app: { fetch: (request: Request) => Response | Promise<Response> }, path = '/about') =>
  app.fetch(new Request('http://localhost' + path, { headers: { accept: 'text/html' } }));

afterEach(() => vi.restoreAllMocks());

describe('page cache', () => {
  it('sends no Cache-Control without the option', async () => {
    const response = await get(appOf(definePage({ access: 'public', component: Hello })));
    expect(response.status).toBe(200);
    expect(response.headers.has('cache-control')).toBe(false);
  });

  it('sends a public max-age for a public page', async () => {
    const response = await get(appOf(definePage({ access: 'public', cache: { maxAge: 300 }, component: Hello })));
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('public, max-age=300');
    expect(await response.text()).toContain('hello');
  });

  it('adds stale-while-revalidate when it is set, and keeps a zero', async () => {
    const swr = await get(appOf(definePage({ access: 'public', cache: { maxAge: 60, staleWhileRevalidate: 600 }, component: Hello })));
    expect(swr.headers.get('cache-control')).toBe('public, max-age=60, stale-while-revalidate=600');
    const zero = await get(appOf(definePage({ access: 'public', cache: { maxAge: 0, staleWhileRevalidate: 0 }, component: Hello })));
    expect(zero.headers.get('cache-control')).toBe('public, max-age=0, stale-while-revalidate=0');
  });

  it('sends it for a public page with a loader', async () => {
    const page = definePage({ access: 'public', cache: { maxAge: 30 }, props, load: () => ({ name: 'a' }), component: Hello });
    expect((await get(appOf(page))).headers.get('cache-control')).toBe('public, max-age=30');
  });

  it('ignores the option on every page that is not public', async () => {
    const rules: AnyAccess[] = [
      'authenticated',
      { auth: 'optional' } as unknown as AnyAccess,
      { auth: 'required' } as unknown as AnyAccess,
    ];
    for (const access of rules) {
      const response = await get(appOf(definePage({ access, cache: { maxAge: 300, staleWhileRevalidate: 60 }, component: Hello })));
      expect(response.status, JSON.stringify(access)).toBe(200);
      expect(response.headers.has('cache-control'), JSON.stringify(access)).toBe(false);
    }
  });

  it('sends nothing on the 401 of a page that is not public', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await get(appOf(definePage({ access: 'authenticated', cache: { maxAge: 300 }, component: Hello }), {}, false));
    expect(response.status).toBe(401);
    expect(response.headers.has('cache-control')).toBe(false);
  });

  it('keeps a Cache-Control the loader set itself', async () => {
    const page = definePage({
      access: 'public',
      cache: { maxAge: 300 },
      props,
      load: (ctx) => {
        ctx.header('Cache-Control', 'no-store');
        return { name: 'a' };
      },
      component: Hello,
    });
    expect((await get(appOf(page))).headers.get('cache-control')).toBe('no-store');
  });

  it('wins over a site-wide Cache-Control from the `headers` option, which still covers the other pages', async () => {
    const pages = createPages({
      pages: {
        '/pages/about.tsx': definePage({ access: 'public', cache: { maxAge: 300 }, component: Hello }),
        '/pages/other.tsx': definePage({ access: 'public', component: Hello }),
      },
      headers: { 'Cache-Control': 'no-cache' },
    });
    const app = createApp().register(pages);
    expect((await get(app)).headers.get('cache-control')).toBe('public, max-age=300');
    expect((await get(app, '/other')).headers.get('cache-control')).toBe('no-cache');
  });

  it('never marks a response that sets a cookie as public', async () => {
    const page = definePage({
      access: 'public',
      cache: { maxAge: 300 },
      props,
      load: (ctx) => {
        ctx.resHeaders.append('set-cookie', 'visit=1; Path=/');
        return { name: 'a' };
      },
      component: Hello,
    });
    const response = await get(appOf(page));
    expect(response.headers.get('set-cookie')).toContain('visit=1');
    expect(response.headers.has('cache-control')).toBe(false);
  });

  it('leaves a Response returned by the loader alone', async () => {
    const page = definePage({ access: 'public', cache: { maxAge: 300 }, props, load: (ctx) => ctx.redirect('/elsewhere', 302), component: Hello });
    const response = await get(appOf(page));
    expect(response.status).toBe(302);
    expect(response.headers.has('cache-control')).toBe(false);
  });

  it('does not cache a 404 from the loader, nor the error pages', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const missing = definePage({ access: 'public', cache: { maxAge: 300 }, props, load: () => notFound(), component: Hello });
    const broken = definePage({
      access: 'public',
      cache: { maxAge: 300 },
      props,
      load: () => {
        throw new Error('boom');
      },
      component: Hello,
    });
    const errorPage = definePage({ access: 'public', cache: { maxAge: 300 }, component: Hello });
    const pages = createPages({
      pages: { '/pages/missing.tsx': missing, '/pages/broken.tsx': broken, '/pages/_404.tsx': errorPage, '/pages/_500.tsx': errorPage },
    });
    const app = createApp().register(pages).notFound(pages.notFound);
    for (const [path, status] of [['/missing', 404], ['/nowhere', 404], ['/broken', 500]] as const) {
      const response = await get(app, path);
      expect(response.status, path).toBe(status);
      expect(response.headers.has('cache-control'), path).toBe(false);
    }
  });

  it('does not cache the answers to a form post', async () => {
    const page = definePage({ access: 'public', cache: { maxAge: 300 }, component: Hello, action: { input, handle: () => undefined } });
    const app = appOf(page);
    const post = (body: string) =>
      app.fetch(
        new Request('http://localhost/about', {
          method: 'POST',
          body,
          headers: { 'content-type': 'application/x-www-form-urlencoded', origin: 'http://localhost', accept: 'text/html' },
        }),
      );
    const rejected = await post('name=no');
    expect(rejected.status).toBe(422);
    expect(rejected.headers.has('cache-control')).toBe(false);
    const handled = await post('name=ok');
    expect(handled.status).toBe(303);
    expect(handled.headers.has('cache-control')).toBe(false);
    expect((await get(app)).headers.get('cache-control')).toBe('public, max-age=300');
  });

  it('is off in dev, where a cached page would hide an edit', async () => {
    const response = await get(appOf(definePage({ access: 'public', cache: { maxAge: 300 }, component: Hello }), { dev: true, overlay: false }));
    expect(response.status).toBe(200);
    expect(response.headers.has('cache-control')).toBe(false);
  });

  it('refuses values that are not whole seconds from zero up', () => {
    const page = (cache: unknown) => definePage({ access: 'public', cache: cache as PageCache, component: Hello });
    expect(() => page({})).toThrow(/maxAge/);
    expect(() => page(300)).toThrow(/cache/);
    expect(() => page(null)).toThrow(/cache/);
    expect(() => page({ maxAge: -1 })).toThrow(/maxAge/);
    expect(() => page({ maxAge: 1.5 })).toThrow(/maxAge/);
    expect(() => page({ maxAge: '60' })).toThrow(/maxAge/);
    expect(() => page({ maxAge: Number.POSITIVE_INFINITY })).toThrow(/maxAge/);
    expect(() => page({ maxAge: 60, staleWhileRevalidate: -5 })).toThrow(/staleWhileRevalidate/);
    expect(() => page({ maxAge: 60, staleWhileRevalidate: Number.NaN })).toThrow(/staleWhileRevalidate/);
    // Validated on a page that is not public too: the option is ignored there, a typo in it is still a typo.
    expect(() => definePage({ access: 'authenticated', cache: { maxAge: -1 }, component: Hello })).toThrow(/maxAge/);
  });
});
