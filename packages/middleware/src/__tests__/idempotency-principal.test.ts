import { createApp, createModule, inspectRoutes } from '@tupik/core';
import type { TupikApp } from '@tupik/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { IDEMPOTENCY_WITHOUT_PRINCIPAL_TAG, idempotency, MemoryTtlStore } from '../index.js';
import type { IdempotencyOptions } from '../index.js';
import { request } from './helpers.js';

type Options = Pick<IdempotencyOptions, 'principal'>;

/** Orders API: `POST /orders` counts its calls and answers with the call number. */
function orders(options: Options & { access?: 'public' | 'authenticated' } = {}) {
  let calls = 0;
  const store = new MemoryTtlStore();
  const { access = 'public', ...idem } = options;
  const middleware = idempotency({ store, ...idem });
  const module = createModule('', { access: 'public' })
    .use(middleware)
    .post('/orders', {
      access,
      handler: async () => {
        calls += 1;
        return { order: calls };
      },
    });
  const app: TupikApp<Record<string, unknown>> = createApp({ authenticate: (ctx) => ({ id: ctx.req.headers.get('x-user') ?? 'anon' }) });
  app.register(module);
  return { app, calls: () => calls };
}

const POST = (user: string, key = 'k1', body = '{"item":1}') =>
  request('/orders', {
    method: 'POST',
    body,
    headers: { 'content-type': 'application/json', 'x-user': user, 'idempotency-key': key },
  });

const tagsOf = (app: TupikApp<Record<string, unknown>>) => inspectRoutes(app).find((route) => route.path === '/orders')?.meta.tags;

afterEach(() => {
  vi.restoreAllMocks();
});

describe('idempotency without principal (keys shared by all callers, documented)', () => {
  it('lets Bob replay the response Alice got for the same key and body', async () => {
    const { app, calls } = orders({});
    expect(await (await app.fetch(POST('alice'))).json()).toEqual({ order: 1 });
    const bob = await app.fetch(POST('bob'));
    expect(bob.headers.get('idempotent-replayed')).toBe('true');
    expect(await bob.json()).toEqual({ order: 1 });
    expect(calls()).toBe(1);
  });

  it('isolates callers with a principal: Bob gets his own response', async () => {
    const { app, calls } = orders({ principal: (ctx) => ctx.req.headers.get('x-user') ?? undefined });
    expect(await (await app.fetch(POST('alice'))).json()).toEqual({ order: 1 });
    expect(await (await app.fetch(POST('bob'))).json()).toEqual({ order: 2 });
    expect(calls()).toBe(2);
  });

  it('principal: false says the sharing is deliberate: same replay, and no audit tag', async () => {
    const { app, calls } = orders({ principal: false });
    expect(await (await app.fetch(POST('alice'))).json()).toEqual({ order: 1 });
    expect(await (await app.fetch(POST('bob'))).json()).toEqual({ order: 1 });
    expect(calls()).toBe(1);
    expect(tagsOf(app)?.has(IDEMPOTENCY_WITHOUT_PRINCIPAL_TAG)).toBe(false);
  });
});

describe('idempotency-without-principal route tag', () => {
  it('is set on every route behind an idempotency() that has no principal', () => {
    const { app } = orders({});
    expect(tagsOf(app)?.has(IDEMPOTENCY_WITHOUT_PRINCIPAL_TAG)).toBe(true);
    expect(IDEMPOTENCY_WITHOUT_PRINCIPAL_TAG).toBe('idempotency-without-principal');
  });

  it('is not set when a principal is given', () => {
    const { app } = orders({ principal: (ctx) => ctx.req.headers.get('x-user') ?? undefined });
    expect(tagsOf(app)?.has(IDEMPOTENCY_WITHOUT_PRINCIPAL_TAG)).toBe(false);
  });

  it('is not set on routes outside the middleware scope', () => {
    const store = new MemoryTtlStore();
    const scoped = createModule('/scoped', { access: 'public' })
      .use(idempotency({ store }))
      .post('/', { handler: () => ({ ok: true }) });
    const open = createModule('/open', { access: 'public' }).post('/', { handler: () => ({ ok: true }) });
    const routes = inspectRoutes(createApp().register(scoped).register(open));
    expect(routes.find((route) => route.path === '/scoped')?.meta.tags.has(IDEMPOTENCY_WITHOUT_PRINCIPAL_TAG)).toBe(true);
    expect(routes.find((route) => route.path === '/open')?.meta.tags.has(IDEMPOTENCY_WITHOUT_PRINCIPAL_TAG)).toBe(false);
  });
});

describe('idempotency without principal on an authenticated route', () => {
  it('warns once per route, naming the route and the fix', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { app } = orders({ access: 'authenticated' });
    await app.fetch(POST('alice', 'k1'));
    await app.fetch(POST('alice', 'k2'));
    await app.fetch(POST('bob', 'k3'));
    expect(warn).toHaveBeenCalledTimes(1);
    const message = String(warn.mock.calls[0]?.[0]);
    expect(message).toContain('POST /orders');
    expect(message).toContain('principal');
    expect(message).toContain('principal: false');
  });

  it('does not warn when a principal is given or the route is public', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await orders({ access: 'authenticated', principal: (ctx) => ctx.req.headers.get('x-user') ?? undefined }).app.fetch(POST('alice'));
    await orders({ access: 'public' }).app.fetch(POST('alice'));
    await orders({ access: 'authenticated', principal: false }).app.fetch(POST('alice'));
    expect(warn).not.toHaveBeenCalled();
  });
});
