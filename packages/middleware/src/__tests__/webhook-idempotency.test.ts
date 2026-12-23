import { createApp, createModule } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import { getRawBody, idempotency, MemoryTtlStore, webhookSignature } from '../index.js';
import { harness, request } from './helpers.js';

const SECRET = 'whsec_test_secret';

async function hmac(secret: string, payload: string, encoding: 'hex' | 'base64' = 'hex'): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const bytes = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)));
  if (encoding === 'base64') return btoa(String.fromCharCode(...bytes));
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

const post = (body: string, headers: Record<string, string>) => request('/', { method: 'POST', body, headers: { 'content-type': 'application/json', ...headers } });

describe('webhookSignature', () => {
  it('github preset: verifies sha256= HMAC and keeps the raw body for the handler', async () => {
    const body = '{"action":"opened"}';
    const { app, calls } = harness(webhookSignature({ preset: 'github', secret: SECRET }), async (ctx) => ({
      text: await ctx.req.text(),
      raw: new TextDecoder().decode(getRawBody(ctx)),
    }));
    const signature = 'sha256=' + (await hmac(SECRET, body));
    const ok = await app.fetch(post(body, { 'x-hub-signature-256': signature }));
    expect(await ok.json()).toEqual({ text: body, raw: body });
    const bad = await app.fetch(post(body + ' ', { 'x-hub-signature-256': signature }));
    expect(bad.status).toBe(401);
    expect(await bad.json()).toMatchObject({ code: 'WEBHOOK_SIGNATURE_INVALID' });
    expect((await app.fetch(post(body, {}))).status).toBe(401);
    expect((await app.fetch(post(body, { 'x-hub-signature-256': 'sha256=zz' }))).status).toBe(401);
    expect(calls()).toBe(1);
  });

  it('accepts any secret of a rotation list and base64 signatures', async () => {
    const body = 'payload';
    const mw = webhookSignature({ secret: ['old-secret-value', SECRET], header: 'x-signature', encoding: 'base64' });
    const { app } = harness(mw);
    expect((await app.fetch(post(body, { 'x-signature': await hmac(SECRET, body, 'base64') }))).status).toBe(200);
  });

  it('stripe preset: t=…,v1=… with a timestamp window', async () => {
    const now = 1_700_000_000_000;
    const body = '{"id":"evt_1"}';
    const mw = webhookSignature({ preset: 'stripe', secret: SECRET, now: () => now });
    const { app } = harness(mw);
    const sign = async (t: number) => `t=${t},v1=deadbeef,v1=${await hmac(SECRET, `${t}.${body}`)}`;
    expect((await app.fetch(post(body, { 'stripe-signature': await sign(now / 1000 - 10) }))).status).toBe(200);
    expect((await app.fetch(post(body, { 'stripe-signature': await sign(now / 1000 - 301) }))).status).toBe(401);
    expect((await app.fetch(post(body, { 'stripe-signature': 'v1=abc' }))).status).toBe(401);
  });

  it('plain HMAC with a timestamp header signs "<timestamp>.<body>"', async () => {
    const now = 1_700_000_000_000;
    const body = 'x';
    const mw = webhookSignature({ secret: SECRET, header: 'x-sig', timestampHeader: 'x-ts', toleranceSec: 60, now: () => now });
    const { app } = harness(mw);
    const ts = String(now / 1000);
    expect((await app.fetch(post(body, { 'x-sig': await hmac(SECRET, `${ts}.${body}`), 'x-ts': ts }))).status).toBe(200);
    const old = String(now / 1000 - 61);
    expect((await app.fetch(post(body, { 'x-sig': await hmac(SECRET, `${old}.${body}`), 'x-ts': old }))).status).toBe(401);
  });

  it('asaas preset: static token compared in constant time', async () => {
    const { app } = harness(webhookSignature({ preset: 'asaas', secret: 'asaas-token-123' }));
    expect((await app.fetch(post('{}', { 'asaas-access-token': 'asaas-token-123' }))).status).toBe(200);
    expect((await app.fetch(post('{}', { 'asaas-access-token': 'asaas-token-12' }))).status).toBe(401);
  });

  it('dedupes deliveries by id with a store and releases failed ones', async () => {
    const store = new MemoryTtlStore();
    let fail = true;
    const { app, calls } = harness(webhookSignature({ preset: 'github', secret: SECRET, store }), () =>
      fail ? new Response('down', { status: 503 }) : { ok: true },
    );
    const body = '{}';
    const headers = { 'x-hub-signature-256': 'sha256=' + (await hmac(SECRET, body)), 'x-github-delivery': 'd-1' };
    expect((await app.fetch(post(body, headers))).status).toBe(503);
    fail = false;
    expect((await app.fetch(post(body, headers))).status).toBe(200);
    const duplicate = await app.fetch(post(body, headers));
    expect(duplicate.status).toBe(200);
    expect(await duplicate.json()).toEqual({ duplicate: true });
    expect(calls()).toBe(2);
  });

  it('rejects oversized bodies and bad configuration', async () => {
    const { app } = harness(webhookSignature({ preset: 'github', secret: SECRET, maxBytes: 4 }));
    expect((await app.fetch(post('0123456789', {}))).status).toBe(413);
    expect(() => webhookSignature({ secret: '', header: 'x' })).toThrow(TypeError);
    expect(() => webhookSignature({ mode: 'token', token: [], header: 'x' })).toThrow(TypeError);
    // @ts-expect-error unknown preset
    expect(() => webhookSignature({ preset: 'nope', secret: 's' })).toThrow(TypeError);
  });
});

describe('idempotency', () => {
  function setup(handler?: (calls: number) => Response | object | Promise<Response | object>) {
    let count = 0;
    const store = new MemoryTtlStore();
    const module = createModule('', { access: 'public' })
      .use(idempotency({ store, principal: (ctx) => ctx.req.headers.get('x-user') ?? undefined }))
      .post('/orders', {
        handler: async () => {
          count += 1;
          return handler === undefined ? { order: count } : handler(count);
        },
      })
      .get('/orders', { handler: () => ({ list: [] }) });
    const app = createApp();
    app.register(module);
    return { app, calls: () => count };
  }
  const order = (key: string | undefined, body = '{"item":1}', user = 'u1') =>
    request('/orders', {
      method: 'POST',
      body,
      headers: { 'content-type': 'application/json', 'x-user': user, ...(key === undefined ? {} : { 'idempotency-key': key }) },
    });

  it('replays the first response for the same key, body and principal', async () => {
    const { app, calls } = setup();
    const first = await app.fetch(order('k1'));
    expect(await first.json()).toEqual({ order: 1 });
    const again = await app.fetch(order('k1'));
    expect(again.status).toBe(200);
    expect(again.headers.get('idempotent-replayed')).toBe('true');
    expect(await again.json()).toEqual({ order: 1 });
    expect(calls()).toBe(1);
    expect(await (await app.fetch(order('k1', '{"item":1}', 'u2'))).json()).toEqual({ order: 2 });
    expect(await (await app.fetch(order(undefined))).json()).toEqual({ order: 3 });
  });

  it('keys on the principal from ctx.getPrincipal() (authenticate runs once, before access)', async () => {
    let authCalls = 0;
    let count = 0;
    const app = createApp({
      authenticate: (ctx) => {
        authCalls += 1;
        const user = ctx.req.headers.get('x-user');
        return user === null ? null : { id: user };
      },
    }).register(
      createModule('', { access: 'authenticated' })
        .use(idempotency({ store: new MemoryTtlStore(), principal: async (ctx) => ((await ctx.getPrincipal()) as { id: string } | null)?.id }))
        .post('/orders', { handler: () => ({ order: (count += 1) }) }),
    );
    expect(await (await app.fetch(order('k1'))).json()).toEqual({ order: 1 });
    expect(await (await app.fetch(order('k1', '{"item":1}', 'u2'))).json()).toEqual({ order: 2 });
    expect(await (await app.fetch(order('k1'))).json()).toEqual({ order: 1 });
    expect(authCalls).toBe(3);
  });

  it('422 for the same key with another body, 409 while the first is running', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    let enter: () => void = () => undefined;
    const entered = new Promise<void>((resolve) => (enter = resolve));
    const { app } = setup(async () => {
      enter();
      await gate;
      return { done: true };
    });
    const running = app.fetch(order('k2'));
    // The handler runs, so the entry is in the store: no guess of how long that takes.
    await entered;
    const conflict = await app.fetch(order('k2'));
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toMatchObject({ code: 'IDEMPOTENCY_IN_PROGRESS' });
    release();
    expect((await running).status).toBe(200);
    const mismatch = await app.fetch(order('k2', '{"item":2}'));
    expect(mismatch.status).toBe(422);
    expect(await mismatch.json()).toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED' });
  });

  it('does not keep 5xx answers and does not replay set-cookie', async () => {
    const { app, calls } = setup((count) =>
      count === 1 ? new Response('no', { status: 500 }) : new Response('{"ok":true}', { status: 201, headers: { 'set-cookie': 'a=1', 'x-kept': '1' } }),
    );
    expect((await app.fetch(order('k3'))).status).toBe(500);
    expect((await app.fetch(order('k3'))).status).toBe(201);
    const replay = await app.fetch(order('k3'));
    expect(replay.status).toBe(201);
    expect(replay.headers.get('x-kept')).toBe('1');
    expect(replay.headers.get('set-cookie')).toBeNull();
    expect(calls()).toBe(2);
  });

  it('rejects malformed keys, can require them and ignores other methods', async () => {
    const { app } = setup();
    expect((await app.fetch(order('x'.repeat(300)))).status).toBe(400);
    expect((await app.fetch(request('/orders', { headers: { 'idempotency-key': 'k' } }))).status).toBe(200);
    const required = harness(idempotency({ store: new MemoryTtlStore(), required: true }));
    const missing = await required.app.fetch(request('/', { method: 'POST' }));
    expect(missing.status).toBe(400);
    expect(await missing.json()).toMatchObject({ code: 'IDEMPOTENCY_KEY_REQUIRED' });
  });

  it('reads the key from a custom header and ignores the default one', async () => {
    const custom = harness(idempotency({ store: new MemoryTtlStore(), header: 'X-Request-Key' }), () => ({ at: Math.random() }));
    const send = (headers: Record<string, string>) => custom.app.fetch(request('/', { method: 'POST', body: '{}', headers }));
    const first = await (await send({ 'x-request-key': 'k1' })).json();
    const again = await send({ 'X-Request-Key': 'k1' });
    expect(again.headers.get('idempotent-replayed')).toBe('true');
    expect(await again.json()).toEqual(first);
    // The default header is just another header here: nothing is stored or replayed for it.
    const plain = await send({ 'idempotency-key': 'k1' });
    expect(plain.headers.get('idempotent-replayed')).toBeNull();
    expect(await plain.json()).not.toEqual(first);

    const required = harness(idempotency({ store: new MemoryTtlStore(), header: 'X-Request-Key', required: true }));
    const missing = await required.app.fetch(request('/', { method: 'POST', headers: { 'idempotency-key': 'k1' } }));
    expect(missing.status).toBe(400);
    expect(await missing.json()).toMatchObject({ code: 'IDEMPOTENCY_KEY_REQUIRED', title: 'X-Request-Key header is required' });
    const invalid = await required.app.fetch(request('/', { method: 'POST', headers: { 'x-request-key': 'x'.repeat(300) } }));
    expect(await invalid.json()).toMatchObject({ code: 'IDEMPOTENCY_KEY_INVALID', title: 'X-Request-Key must be 1-255 visible ASCII characters' });
  });

  it('rejects a header option that is not a header name', () => {
    for (const header of ['', 'bad name', 'bad:name', 'ação']) {
      expect(() => idempotency({ store: new MemoryTtlStore(), header })).toThrow(TypeError);
    }
  });
});
