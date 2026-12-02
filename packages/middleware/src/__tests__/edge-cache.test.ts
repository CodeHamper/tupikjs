import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { classify, createApp, createModule } from '@tupik/core';
import { edgeCache } from '../edge-cache.js';
import type { EdgeCacheStore } from '../edge-cache.js';

/** In-memory Cache API: keyed by URL, stores a copy like `caches.default` does. */
class MemoryCache implements EdgeCacheStore {
  readonly entries = new Map<string, Response>();
  async match(request: Request): Promise<Response | undefined> {
    return this.entries.get(request.url)?.clone();
  }
  async put(request: Request, response: Response): Promise<void> {
    this.entries.set(request.url, new Response(await response.arrayBuffer(), response));
  }
}

const Product = z.object({ id: z.string(), name: z.string() });
const Patient = classify(z.object({ id: z.string(), email: z.string() }), { email: 'pii' });

/** Runs `waitUntil` tasks so the test can await the background `put`. */
function executionCtx() {
  const pending: Promise<unknown>[] = [];
  return { waitUntil: (promise: Promise<unknown>) => void pending.push(promise), passThroughOnException: () => undefined, settle: () => Promise.all(pending) };
}

function setup(options: { header?: boolean } = {}) {
  const cache = new MemoryCache();
  let calls = 0;
  const count = () => (calls += 1);
  const app = createApp({ authenticate: (ctx) => (ctx.req.headers.get('authorization') === 'Bearer ana' ? { id: 'ana' } : null) })
    .use(edgeCache({ maxAge: 60, cache, header: options.header ?? true }))
    .register(
      createModule()
        .access('public')
        .get('/products/:id', { schema: { response: { 200: Product } }, handler: (ctx) => (count(), { id: ctx.params.id, name: 'Lamp' }) })
        .get('/patients/:id', { schema: { response: { 200: Patient } }, handler: (ctx) => (count(), { id: ctx.params.id, email: 'a@b.c' }) })
        .get('/greeting', { access: { auth: 'optional' }, handler: (ctx) => (count(), { hello: ctx.principal === null ? 'guest' : 'ana' }) })
        .get('/private', { handler: (ctx) => (count(), ctx.header('cache-control', 'private, max-age=10').json({ ok: true })) })
        .get('/cookie', { handler: (ctx) => (count(), ctx.setCookie('a', '1').json({ ok: true })) })
        .get('/missing', { handler: (ctx) => (count(), ctx.status(404).json({ ok: false })) })
        .get('/own-cc', { handler: (ctx) => (count(), ctx.header('cache-control', 'public, max-age=5').json({ ok: true })) })
        .post('/products', { handler: () => (count(), { created: true }) }),
    )
    .register(createModule('', { access: 'authenticated' }).get('/me', { handler: (ctx) => (count(), { id: (ctx.principal as { id: string }).id }) }));
  return { app, cache, calls: () => calls };
}

async function get(app: ReturnType<typeof setup>['app'], path: string, init: RequestInit = {}) {
  const runtime = executionCtx();
  const response = await app.fetch(new Request('https://shop.example' + path, init), {}, runtime);
  await runtime.settle();
  return response;
}

describe('edgeCache', () => {
  it('serves a public route from the cache after the first request', async () => {
    const { app, cache, calls } = setup();
    const first = await get(app, '/products/1');
    expect(first.headers.get('x-tupik-cache')).toBe('MISS');
    expect(await first.json()).toEqual({ id: '1', name: 'Lamp' });
    expect(cache.entries.get('https://shop.example/products/1')?.headers.get('cache-control')).toBe('public, s-maxage=60');

    const second = await get(app, '/products/1');
    expect(second.headers.get('x-tupik-cache')).toBe('HIT');
    expect(await second.json()).toEqual({ id: '1', name: 'Lamp' });
    // The client never sees the edge TTL nor the internal marker.
    expect(second.headers.get('cache-control')).toBeNull();
    expect(second.headers.get('x-tupik-origin-cache-control')).toBeNull();
    expect(calls()).toBe(1);
  });

  it('keys by path and query', async () => {
    const { app, calls } = setup();
    await get(app, '/products/1?lang=pt');
    await get(app, '/products/1?lang=en');
    await get(app, '/products/1?lang=pt');
    expect(calls()).toBe(2);
  });

  it('answers a hit with the cache-control the app sent', async () => {
    const { app } = setup();
    await get(app, '/own-cc');
    const hit = await get(app, '/own-cc');
    expect(hit.headers.get('x-tupik-cache')).toBe('HIT');
    expect(hit.headers.get('cache-control')).toBe('public, max-age=5');
  });

  it('never caches a route whose response carries personal data', async () => {
    const { app, cache, calls } = setup();
    expect((await get(app, '/patients/1')).headers.get('x-tupik-cache')).toBe('BYPASS');
    await get(app, '/patients/1');
    expect(calls()).toBe(2);
    expect(cache.entries.size).toBe(0);
  });

  it('never caches authenticated or optional-auth routes, nor requests with credentials', async () => {
    const { app, cache, calls } = setup();
    await get(app, '/me', { headers: { authorization: 'Bearer ana' } });
    await get(app, '/me', { headers: { authorization: 'Bearer ana' } });
    await get(app, '/greeting');
    await get(app, '/greeting', { headers: { authorization: 'Bearer ana' } });
    await get(app, '/products/2', { headers: { cookie: 'session=x' } });
    await get(app, '/products/2', { headers: { cookie: 'session=x' } });
    expect(calls()).toBe(6);
    expect(cache.entries.size).toBe(0);
  });

  it('does not store private, cookie-setting, non-200 or non-GET responses', async () => {
    const { app, cache, calls } = setup();
    for (const path of ['/private', '/cookie', '/missing']) {
      await get(app, path);
      await get(app, path);
    }
    await get(app, '/products', { method: 'POST' });
    expect(calls()).toBe(7);
    expect(cache.entries.size).toBe(0);
  });

  it('passes through when no cache is available (outside Workers)', async () => {
    let calls = 0;
    const app = createApp()
      .use(edgeCache({ maxAge: 60 }))
      .register(createModule().access('public').get('/x', { handler: () => ((calls += 1), { ok: true }) }));
    await app.fetch(new Request('https://a.example/x'));
    await app.fetch(new Request('https://a.example/x'));
    expect(calls).toBe(2);
  });

  it('rejects a missing or invalid maxAge', () => {
    expect(() => edgeCache({ maxAge: 0 })).toThrow(TypeError);
    expect(() => edgeCache({ maxAge: 1.5 })).toThrow(TypeError);
  });

  it('omits the status header unless asked', async () => {
    const { app } = setup({ header: false });
    expect((await get(app, '/products/3')).headers.has('x-tupik-cache')).toBe(false);
  });
});
