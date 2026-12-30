import { createApp, createModule } from '@tupik/core';
import { describe, expect, it, vi } from 'vitest';
import { createTestApp } from '../index.js';

interface User {
  id: string;
  name: string;
}

function buildApp() {
  const app = createApp();
  app.register(
    createModule('/users').access('public')
      .get('/:id', {
        handler: (ctx) => ctx.json({ id: ctx.params['id'], name: 'Ada' }),
      })
      .post('/', {
        handler: async (ctx) => {
          const contentType = ctx.req.headers.get('content-type') ?? '';
          if (contentType.includes('application/json')) {
            return ctx.status(201).json({ received: ctx.body, contentType });
          }
          if (contentType.startsWith('text/')) {
            return ctx.status(201).json({ text: await ctx.req.text(), contentType });
          }
          const bytes = new Uint8Array(await ctx.req.arrayBuffer());
          return ctx.status(201).json({ bytes: Array.from(bytes), contentType });
        },
      })
      .delete('/:id', {
        handler: () => new Response(null, { status: 204 }),
      }),
  );
  app.register(
    createModule('/echo').access('public')
      .get('/', {
        handler: (ctx) => {
          const url = new URL(ctx.req.url);
          return ctx.header('x-echo', 'yes').json({
            url: ctx.req.url,
            search: Object.fromEntries(url.searchParams),
            custom: ctx.req.headers.get('x-custom'),
            cookie: ctx.req.headers.get('cookie'),
          });
        },
      })
      .get('/text', { handler: (ctx) => ctx.text('plain') })
      .get('/binary', {
        handler: () =>
          new Response(new Uint8Array([1, 2, 255]), {
            headers: { 'content-type': 'application/octet-stream' },
          }),
      })
      .get('/problem', {
        handler: () =>
          new Response(JSON.stringify({ title: 'nope' }), {
            status: 400,
            headers: { 'content-type': 'application/problem+json' },
          }),
      })
      .get('/boom', {
        handler: () => {
          throw new Error('boom');
        },
      }),
  );
  return app;
}

describe('createTestApp — inject', () => {
  it('GET with a path param returns 200 and a typed JSON body', async () => {
    const t = createTestApp(buildApp());
    const res = await t.inject<User>({ path: '/users/42' });

    expect(res.status).toBe(200);
    expect(res.ok).toBe(true);
    expect(res.body).toEqual({ id: '42', name: 'Ada' });
    const name: string = res.body.name;
    expect(name).toBe('Ada');
  });

  it('sends a null body as JSON null', async () => {
    const app = createApp();
    app.register(createModule('/echo').post('/', { access: 'public', handler: (ctx) => ({ body: ctx.body }) }));
    const res = await createTestApp(app).inject<{ body: unknown }>({ method: 'POST', path: '/echo', body: null });
    expect(res.body).toEqual({ body: null });
  });

  it('merges query into an existing querystring and forwards headers and cookies', async () => {
    const t = createTestApp(buildApp());
    const res = await t.inject<{ search: Record<string, string>; custom: string; cookie: string }>({
      path: '/echo?x=1',
      query: { y: 2, flag: true, skipped: undefined },
      headers: { 'x-custom': 'abc' },
      cookies: { session: 's1', theme: 'dark' },
    });

    expect(res.body.search).toEqual({ x: '1', y: '2', flag: 'true' });
    expect(res.body.custom).toBe('abc');
    expect(res.body.cookie).toBe('session=s1; theme=dark');
  });

  it('accepts a Headers instance', async () => {
    const t = createTestApp(buildApp());
    const res = await t.get<{ custom: string }>('/echo', { headers: new Headers({ 'x-custom': 'h' }) });
    expect(res.body.custom).toBe('h');
  });

  it('escapes cookie values to prevent ; / = injection', async () => {
    const seen: Request[] = [];
    const t = createTestApp({
      fetch: (request: Request) => {
        seen.push(request);
        return Promise.resolve(new Response(''));
      },
    });
    await t.get('/', { cookies: { session: 'a;b=c', evil: 'x; injected=1', space: 'a b', pct: '100%' } });
    const cookie = seen[0]?.headers.get('cookie') ?? '';
    expect(cookie).toBe(
      'session=' + encodeURIComponent('a;b=c') +
      '; evil=' + encodeURIComponent('x; injected=1') +
      '; space=a%20b' +
      '; pct=100%25',
    );
    // structural separators stay intact: one k=v pair per cookie
    expect(cookie.split('; ').length).toBe(4);
  });

  it('appends cookies to an explicit cookie header', async () => {
    const t = createTestApp(buildApp());
    const res = await t.get<{ cookie: string }>('/echo', {
      headers: { cookie: 'a=1' },
      cookies: { b: '2' },
    });
    expect(res.body.cookie).toBe('a=1; b=2');
  });

  it('post with an object sends JSON with content-type application/json', async () => {
    const t = createTestApp(buildApp());
    const res = await t.post<{ received: unknown; contentType: string }>('/users', { name: 'Grace' });

    expect(res.status).toBe(201);
    expect(res.body.received).toEqual({ name: 'Grace' });
    expect(res.body.contentType).toBe('application/json');
  });

  it('does not overwrite an explicit content-type', async () => {
    const t = createTestApp(buildApp());
    const res = await t.post<{ received: unknown; contentType: string }>(
      '/users',
      { a: 1 },
      { headers: { 'Content-Type': 'application/vnd.api+json; charset=utf-8' } },
    );
    expect(res.body.contentType).toBe('application/vnd.api+json; charset=utf-8');
  });

  it('post with a string sends raw text', async () => {
    const t = createTestApp(buildApp());
    const res = await t.post<{ text: string; contentType: string }>('/users', 'hello');

    expect(res.body.text).toBe('hello');
    expect(res.body.contentType).toBe('text/plain; charset=utf-8');
  });

  it('DELETE 204 has an undefined body and ok true', async () => {
    const t = createTestApp(buildApp());
    const res = await t.delete('/users/1');

    expect(res.status).toBe(204);
    expect(res.ok).toBe(true);
    expect(res.body).toBeUndefined();
    expect(res.text).toBe('');
  });

  it('404 resolves with ok false and a JSON body', async () => {
    const t = createTestApp(buildApp());
    const res = await t.get<{ code: string }>('/missing');

    expect(res.status).toBe(404);
    expect(res.ok).toBe(false);
    expect(res.body).toEqual({ code: 'NOT_FOUND', message: 'Route not found' });
  });

  it('json<T>() and header() work', async () => {
    const t = createTestApp(buildApp());
    const res = await t.get('/echo');

    expect(res.json<{ cookie: string | null }>().cookie).toBeNull();
    expect(res.header('X-Echo')).toBe('yes');
    expect(res.header('x-missing')).toBeNull();

    const text = await t.get('/echo/text');
    expect(text.body).toBe('plain');
    expect(() => text.json()).toThrow();
  });

  it('parses +json content types', async () => {
    const t = createTestApp(buildApp());
    const res = await t.get('/echo/problem');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ title: 'nope' });
  });

  it('returns non-text responses as Uint8Array', async () => {
    const t = createTestApp(buildApp());
    const res = await t.get<Uint8Array>('/echo/binary');
    expect(res.body).toBeInstanceOf(Uint8Array);
    expect(Array.from(res.body)).toEqual([1, 2, 255]);
  });

  it('head() returns headers without a body', async () => {
    const t = createTestApp(buildApp());
    const res = await t.head('/users/7');

    expect(res.status).toBe(200);
    expect(res.header('content-type')).toContain('application/json');
    expect(res.text).toBe('');
    expect(res.body).toBeUndefined();
  });

  it('sends Uint8Array and ArrayBuffer bodies as binary', async () => {
    const t = createTestApp(buildApp());
    const bytes = await t.post<{ bytes: number[] }>('/users', new Uint8Array([0, 1, 254]));
    expect(bytes.body.bytes).toEqual([0, 1, 254]);

    const buffer = await t.post<{ bytes: number[] }>('/users', new Uint8Array([9, 8]).buffer);
    expect(buffer.body.bytes).toEqual([9, 8]);
  });

  it('builds the Request with a custom baseUrl', async () => {
    const t = createTestApp(buildApp(), { baseUrl: 'https://api.example.com/' });
    expect(t.baseUrl).toBe('https://api.example.com');
    const res = await t.get<{ url: string }>('/echo?q=1');
    expect(res.body.url).toBe('https://api.example.com/echo?q=1');
  });

  it('trims 100k trailing slashes from baseUrl and nothing else', async () => {
    const t = createTestApp(buildApp(), { baseUrl: `https://api.example.com/v1${'/'.repeat(100_000)}` });
    expect(t.baseUrl).toBe('https://api.example.com/v1');
    expect(createTestApp(buildApp(), { baseUrl: '/' }).baseUrl).toBe('');
    expect(createTestApp(buildApp(), { baseUrl: '' }).baseUrl).toBe('');
    expect(createTestApp(buildApp(), { baseUrl: 'https://api.example.com//v1' }).baseUrl).toBe('https://api.example.com//v1');
  });

  it('defaults baseUrl to http://test.local and exposes the app', async () => {
    const app = buildApp();
    const t = createTestApp(app);
    expect(t.baseUrl).toBe('http://test.local');
    expect(t.app).toBe(app);
  });

  it('a throwing handler resolves to 500 instead of rejecting', async () => {
    const t = createTestApp(buildApp());
    const res = await t.get('/echo/boom');
    expect(res.status).toBe(500);
    expect(res.ok).toBe(false);
  });

  it('rejects only when app.fetch itself throws', async () => {
    const t = createTestApp({
      fetch: () => Promise.reject(new Error('fetch failed')),
    });
    await expect(t.get('/')).rejects.toThrow('fetch failed');
  });

  it('put/patch send the right method and GET carries no body', async () => {
    const seen: Array<{ method: string; body: string }> = [];
    const t = createTestApp({
      fetch: async (request: Request) => {
        seen.push({ method: request.method, body: request.body === null ? '<null>' : await request.text() });
        return new Response('');
      },
    });
    await t.put('/a', { a: 1 });
    await t.patch('/a', 'x');
    await t.inject({ method: 'get', path: '/a', body: { ignored: true } });
    expect(seen).toEqual([
      { method: 'PUT', body: '{"a":1}' },
      { method: 'PATCH', body: 'x' },
      { method: 'GET', body: '<null>' },
    ]);
  });

  it('handles edge inputs: empty query/cookies, Blob body, path without slash, blank JSON', async () => {
    const seen: Request[] = [];
    const t = createTestApp({
      fetch: (request: Request) => {
        seen.push(request);
        return Promise.resolve(
          new Response('  ', { headers: { 'content-type': 'application/json' } }),
        );
      },
    });
    const res = await t.post('echo', new Blob(['blob!'], { type: 'text/x-blob' }), {
      query: { skipped: undefined },
      cookies: {},
    });

    const request = seen[0];
    expect(request?.url).toBe('http://test.local/echo');
    expect(request?.headers.get('cookie')).toBeNull();
    expect(request?.headers.get('content-type')).toBe('text/x-blob');
    expect(await request?.text()).toBe('blob!');
    expect(res.body).toBeUndefined();
    expect(res.text).toBe('  ');
  });

  it('close() calls app.stop() once and is idempotent', async () => {
    const stop = vi.fn(() => Promise.resolve());
    const t = createTestApp({ fetch: () => Promise.resolve(new Response('')), stop });
    await t.close();
    await t.close();
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('close() works for apps without stop()', async () => {
    const t = createTestApp({ fetch: () => Promise.resolve(new Response('')) });
    await expect(t.close()).resolves.toBeUndefined();
  });
});
