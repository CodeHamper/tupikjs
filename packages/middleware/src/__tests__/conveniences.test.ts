import { describe, expect, it } from 'vitest';
import { basicAuth, cacheControl, etag, locale, maintenance } from '../index.js';
import { harness, request } from './helpers.js';

const basic = (user: string, pass: string) => 'Basic ' + btoa(user + ':' + pass);

describe('basicAuth', () => {
  const users = { admin: 'correct horse' };

  it('challenges without or with wrong credentials', async () => {
    const { app, calls } = harness(basicAuth({ users, realm: 'ops' }));
    const missing = await app.fetch(request('/'));
    expect(missing.status).toBe(401);
    expect(missing.headers.get('www-authenticate')).toBe('Basic realm="ops", charset="UTF-8"');
    expect((await app.fetch(request('/', { headers: { authorization: basic('admin', 'nope') } }))).status).toBe(401);
    expect((await app.fetch(request('/', { headers: { authorization: 'Basic %%%' } }))).status).toBe(401);
    expect(calls()).toBe(0);
  });

  it('lets valid credentials through, also via verify', async () => {
    const { app } = harness(basicAuth({ users }));
    expect((await app.fetch(request('/', { headers: { authorization: basic('admin', 'correct horse') } }))).status).toBe(200);
    const custom = harness(basicAuth({ verify: (user, pass) => user === 'a' && pass === 'b:c' }));
    expect((await custom.app.fetch(request('/', { headers: { authorization: basic('a', 'b:c') } }))).status).toBe(200);
  });

  it('needs users or verify and a safe realm', () => {
    // @ts-expect-error one of users/verify is required
    expect(() => basicAuth({})).toThrow(TypeError);
    expect(() => basicAuth({ users, realm: 'a"b' })).toThrow(TypeError);
    expect(() => basicAuth({ users: {} })).toThrow(TypeError);
  });
});

describe('maintenance', () => {
  it('answers 503 with Retry-After while enabled, unless allowed', async () => {
    const { app, calls } = harness(
      maintenance({ enabled: true, retryAfter: 120, allow: (ctx) => ctx.req.headers.get('x-ops') === '1' }),
    );
    const blocked = await app.fetch(request('/'));
    expect(blocked.status).toBe(503);
    expect(blocked.headers.get('retry-after')).toBe('120');
    expect(await blocked.json()).toMatchObject({ code: 'MAINTENANCE' });
    expect((await app.fetch(request('/', { headers: { 'x-ops': '1' } }))).status).toBe(200);
    expect(calls()).toBe(1);
  });

  it('reads enabled per request and accepts a Date', async () => {
    let on = false;
    const until = new Date('2030-01-01T00:00:00Z');
    const { app } = harness(maintenance({ enabled: () => on, retryAfter: until }));
    expect((await app.fetch(request('/'))).status).toBe(200);
    on = true;
    expect((await app.fetch(request('/'))).headers.get('retry-after')).toBe(until.toUTCString());
  });
});

describe('locale', () => {
  const pick = locale({ locales: ['en', 'pt-BR'] as const, fallback: 'en' });

  it('negotiates Accept-Language with q-values and base languages', async () => {
    let seen = '';
    const { app } = harness(pick, (ctx) => {
      seen = pick.get(ctx);
      return {};
    });
    const response = await app.fetch(request('/', { headers: { 'accept-language': 'fr;q=1, pt;q=0.8, en;q=0.5' } }));
    expect(seen).toBe('pt-BR');
    expect(response.headers.get('vary')?.toLowerCase()).toContain('accept-language');
    expect(response.headers.get('content-language')).toBe('pt-BR');
    await app.fetch(request('/', { headers: { 'accept-language': 'de' } }));
    expect(seen).toBe('en');
    await app.fetch(request('/'));
    expect(seen).toBe('en');
    await app.fetch(request('/', { headers: { 'accept-language': 'PT-br, en;q=0' } }));
    expect(seen).toBe('pt-BR');
  });

  it('rejects a fallback outside the list', () => {
    // @ts-expect-error fallback must be one of the locales
    expect(() => locale({ locales: ['en'], fallback: 'pt' })).toThrow(TypeError);
  });
});

describe('cacheControl', () => {
  it('applies the route value to anonymous GET responses', async () => {
    const { app } = harness(cacheControl({ value: 'public, max-age=60' }));
    expect((await app.fetch(request('/'))).headers.get('cache-control')).toBe('public, max-age=60');
  });

  it('uses no-store for authenticated requests and for errors and writes', async () => {
    const { app } = harness(cacheControl({ value: 'public, max-age=60' }));
    expect((await app.fetch(request('/', { headers: { cookie: 'a=1' } }))).headers.get('cache-control')).toBe('no-store');
    expect((await app.fetch(request('/', { headers: { authorization: 'Bearer x' } }))).headers.get('cache-control')).toBe('no-store');
    expect((await app.fetch(request('/', { method: 'POST' }))).headers.get('cache-control')).toBe('no-store');
    const failing = harness(cacheControl({ value: 'public, max-age=60' }), () => new Response('x', { status: 500 }));
    expect((await failing.app.fetch(request('/'))).headers.get('cache-control')).toBe('no-store');
  });

  it('keeps a value the handler set and honors a custom authenticated rule', async () => {
    const own = harness(cacheControl({ value: 'public' }), () => new Response('x', { headers: { 'cache-control': 'max-age=5' } }));
    expect((await own.app.fetch(request('/'))).headers.get('cache-control')).toBe('max-age=5');
    const custom = harness(cacheControl({ value: 'public', authenticated: () => false }));
    expect((await custom.app.fetch(request('/', { headers: { cookie: 'a=1' } }))).headers.get('cache-control')).toBe('public');
  });
});

describe('etag', () => {
  it('adds a weak ETag and answers 304 on If-None-Match', async () => {
    const { app } = harness(etag(), () => ({ hello: 'world' }));
    const first = await app.fetch(request('/'));
    const tag = first.headers.get('etag');
    expect(tag).toMatch(/^W\/"[A-Za-z0-9_-]+"$/);
    const second = await app.fetch(request('/', { headers: { 'if-none-match': `"other", ${tag ?? ''}` } }));
    expect(second.status).toBe(304);
    expect(await second.text()).toBe('');
    expect(second.headers.get('etag')).toBe(tag);
    const star = await app.fetch(request('/', { headers: { 'if-none-match': '*' } }));
    expect(star.status).toBe(304);
  });

  it('strong tags, existing tags and non-GET requests', async () => {
    const strong = harness(etag({ weak: false }), () => ({ a: 1 }));
    expect((await strong.app.fetch(request('/'))).headers.get('etag')).toMatch(/^"[A-Za-z0-9_-]+"$/);
    const own = harness(etag(), () => new Response('x', { headers: { etag: '"v1"' } }));
    expect((await own.app.fetch(request('/', { headers: { 'if-none-match': 'W/"v1"' } }))).status).toBe(304);
    const post = harness(etag(), () => ({ a: 1 }));
    expect((await post.app.fetch(request('/', { method: 'POST' }))).headers.get('etag')).toBeNull();
  });

  it('skips streams and errors', async () => {
    const sse = harness(etag(), () => new Response('data: x\n\n', { headers: { 'content-type': 'text/event-stream' } }));
    expect((await sse.app.fetch(request('/'))).headers.get('etag')).toBeNull();
    const failing = harness(etag(), () => new Response('no', { status: 404 }));
    expect((await failing.app.fetch(request('/'))).headers.get('etag')).toBeNull();
  });
});
