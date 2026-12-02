import { describe, expect, it } from 'vitest';
import { apiKey, captcha, clientIp, generateApiKey, getTenantId, hashApiKey, tenant } from '../index.js';
import type { ApiKeyRecord } from '../index.js';
import { harness, request } from './helpers.js';
import { createApp, createModule } from '@tupik/core';

describe('tenant', () => {
  const workspaces = tenant<{ id: string; plan: 'pro' }>({
    from: 'header',
    verify: (_ctx, id) => (id === 'w1' ? { id, plan: 'pro' } : undefined),
  });

  it('resolves x-workspace-id, verifies it and exposes the typed tenant', async () => {
    let seen: unknown;
    const { app } = harness(workspaces, (ctx) => {
      seen = { tenant: workspaces.get(ctx), id: getTenantId(ctx) };
      return {};
    });
    expect((await app.fetch(request('/', { headers: { 'x-workspace-id': 'w1' } }))).status).toBe(200);
    expect(seen).toEqual({ tenant: { id: 'w1', plan: 'pro' }, id: 'w1' });
  });

  it('rejects missing, malformed and unverified tenants', async () => {
    const { app, calls } = harness(workspaces);
    const missing = await app.fetch(request('/'));
    expect(missing.status).toBe(400);
    expect(await missing.json()).toMatchObject({ code: 'TENANT_REQUIRED' });
    expect((await app.fetch(request('/', { headers: { 'x-workspace-id': 'a b' } }))).status).toBe(400);
    const denied = await app.fetch(request('/', { headers: { 'x-workspace-id': 'w2' } }));
    expect(denied.status).toBe(403);
    expect(await denied.json()).toMatchObject({ code: 'TENANT_FORBIDDEN' });
    expect(calls()).toBe(0);
  });

  it('reads a subdomain under baseDomain or a custom function', async () => {
    const bySub = tenant({ from: 'subdomain', baseDomain: 'app.example.com', verify: (_ctx, id) => id });
    let seen: unknown;
    const sub = harness(bySub, (ctx) => ((seen = bySub.get(ctx)), {}));
    await sub.app.fetch(new Request('https://acme.app.example.com/'));
    expect(seen).toBe('acme');
    expect((await sub.app.fetch(new Request('https://a.b.app.example.com/'))).status).toBe(400);
    expect((await sub.app.fetch(new Request('https://app.example.com/'))).status).toBe(400);

    const custom = tenant({ from: (ctx) => new URL(ctx.req.url).searchParams.get('t') ?? undefined, verify: (_ctx, id) => id });
    const fn = harness(custom, (ctx) => ((seen = custom.get(ctx)), {}));
    await fn.app.fetch(request('/?t=x1'));
    expect(seen).toBe('x1');
  });

  it('optional tenants and creation errors', async () => {
    const optional = tenant({ from: 'header', required: false, verify: (_ctx, id) => id });
    let seen: unknown = 'unset';
    const { app } = harness(optional, (ctx) => ((seen = optional.get(ctx)), {}));
    expect((await app.fetch(request('/'))).status).toBe(200);
    expect(seen).toBeUndefined();
    // @ts-expect-error verify is mandatory
    expect(() => tenant({ from: 'header' })).toThrow(/verify/);
    // @ts-expect-error subdomain needs baseDomain
    expect(() => tenant({ from: 'subdomain', verify: () => true })).toThrow(/baseDomain/);
  });
});

describe('apiKey', () => {
  const PREFIX = 'tpk_live_';

  async function setup(scopes: readonly string[] = ['read']) {
    const { key, hash } = await generateApiKey(PREFIX);
    const records = new Map<string, ApiKeyRecord<{ org: string }>>([[hash, { hash, principal: { org: 'o1' }, scopes }]]);
    const seen: string[] = [];
    const keys = apiKey<{ org: string }>({
      prefix: PREFIX,
      scopes: ['read'],
      lookup: (digest) => {
        seen.push(digest);
        return records.get(digest);
      },
    });
    return { key, hash, keys, seen, records };
  }

  it('generates prefixed keys whose SHA-256 is all the server keeps', async () => {
    const { key, hash } = await generateApiKey(PREFIX);
    expect(key).toMatch(/^tpk_live_[A-Za-z0-9_-]{43}$/);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(await hashApiKey(key)).toBe(hash);
  });

  it('accepts x-api-key or Bearer and exposes principal and scopes', async () => {
    const { key, keys, seen, hash } = await setup();
    let found: unknown;
    const { app } = harness(keys, (ctx) => ((found = keys.get(ctx)), {}));
    expect((await app.fetch(request('/', { headers: { 'x-api-key': key } }))).status).toBe(200);
    expect(found).toEqual({ principal: { org: 'o1' }, scopes: ['read'] });
    expect((await app.fetch(request('/', { headers: { authorization: 'Bearer ' + key } }))).status).toBe(200);
    expect(seen).toEqual([hash, hash]);
  });

  it('rejects missing, foreign, unknown, expired and under-scoped keys', async () => {
    const { key, keys, records, hash } = await setup(['write']);
    const { app, calls } = harness(keys);
    const missing = await app.fetch(request('/'));
    expect(missing.status).toBe(401);
    expect(await missing.json()).toMatchObject({ code: 'API_KEY_INVALID' });
    expect((await app.fetch(request('/', { headers: { 'x-api-key': 'other_' + key } }))).status).toBe(401);
    expect((await app.fetch(request('/', { headers: { 'x-api-key': PREFIX + 'A'.repeat(43) } }))).status).toBe(401);
    const scoped = await app.fetch(request('/', { headers: { 'x-api-key': key } }));
    expect(scoped.status).toBe(403);
    expect(await scoped.json()).toMatchObject({ code: 'INSUFFICIENT_SCOPE' });
    records.set(hash, { hash, principal: { org: 'o1' }, scopes: ['read'], expiresAt: 0 });
    expect((await app.fetch(request('/', { headers: { 'x-api-key': key } }))).status).toBe(401);
    records.set(hash, { hash: 'f'.repeat(64), principal: { org: 'o1' }, scopes: ['read'] });
    expect((await app.fetch(request('/', { headers: { 'x-api-key': key } }))).status).toBe(401);
    expect(calls()).toBe(0);
  });

  it('validates the prefix', () => {
    expect(() => apiKey({ prefix: '', lookup: () => undefined })).toThrow(TypeError);
  });
});

describe('captcha', () => {
  function fakeFetch(reply: (body: URLSearchParams) => unknown) {
    const bodies: URLSearchParams[] = [];
    const fetcher = async (_url: string | URL | Request, init?: RequestInit) => {
      const body = new URLSearchParams(String(init?.body));
      bodies.push(body);
      const value = reply(body);
      if (value instanceof Error) throw value;
      return Response.json(value);
    };
    return { fetcher, bodies };
  }

  const appWith = (middleware: Parameters<typeof harness>[0]) => {
    const module = createModule('', { access: 'public' }).use(clientIp({ trust: 'cloudflare' })).use(middleware).post('/', { handler: () => ({ ok: true }) }).get('/', { handler: () => ({}) });
    const app = createApp();
    app.register(module);
    return app;
  };
  const post = (headers: Record<string, string>) => request('/', { method: 'POST', headers });

  it('verifies the token with siteverify (secret, response, remoteip)', async () => {
    const { fetcher, bodies } = fakeFetch((body) => ({ success: body.get('response') === 'good', hostname: 'app.example' }));
    const app = appWith(captcha({ secret: 's3cret', fetch: fetcher, hostname: 'app.example' }));
    expect((await app.fetch(post({ 'cf-turnstile-response': 'good', 'cf-connecting-ip': '203.0.113.5' }))).status).toBe(200);
    expect(bodies[0]?.get('secret')).toBe('s3cret');
    expect(bodies[0]?.get('remoteip')).toBe('203.0.113.5');
    const bad = await app.fetch(post({ 'cf-turnstile-response': 'bad' }));
    expect(bad.status).toBe(403);
    expect(await bad.json()).toMatchObject({ code: 'CAPTCHA_INVALID' });
    expect((await app.fetch(post({}))).status).toBe(403);
    expect((await app.fetch(request('/'))).status).toBe(200);
  });

  it('fails closed on network errors and on hostname/action mismatch', async () => {
    const down = appWith(captcha({ secret: 's', fetch: fakeFetch(() => new Error('down')).fetcher }));
    const response = await down.fetch(post({ 'cf-turnstile-response': 't' }));
    expect(response.status).toBe(503);
    expect(await response.json()).toMatchObject({ code: 'CAPTCHA_UNAVAILABLE' });
    const wrongHost = appWith(captcha({ secret: 's', hostname: 'a.example', fetch: fakeFetch(() => ({ success: true, hostname: 'b.example' })).fetcher }));
    expect((await wrongHost.fetch(post({ 'cf-turnstile-response': 't' }))).status).toBe(403);
    const wrongAction = appWith(captcha({ secret: 's', action: 'login', fetch: fakeFetch(() => ({ success: true, action: 'signup' })).fetcher }));
    expect((await wrongAction.fetch(post({ 'cf-turnstile-response': 't' }))).status).toBe(403);
  });

  it('refuses to start without a secret unless skipping is explicit and not in production', async () => {
    expect(() => captcha({ secret: undefined })).toThrow(/secret/);
    expect(() => captcha({ secret: '', allowMissingSecretInDev: true, production: true })).toThrow(/production/);
    const dev = appWith(captcha({ secret: undefined, allowMissingSecretInDev: true }));
    expect((await dev.fetch(post({}))).status).toBe(200);
  });
});
