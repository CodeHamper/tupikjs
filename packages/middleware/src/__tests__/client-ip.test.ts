import { describe, expect, it } from 'vitest';
import { clientIp, getClientIp, ipAllow, rateLimit } from '../index.js';
import { harness, request } from './helpers.js';
import { createApp, createModule } from '@tupik/core';

describe('clientIp', () => {
  it('stores the IP resolved with the rateLimit trust rules', async () => {
    let seen: string | undefined = 'unset';
    const { app } = harness(clientIp({ trust: 'proxy', trustedHops: 2 }), (ctx) => {
      seen = getClientIp(ctx);
      return { ok: true };
    });
    await app.fetch(request('/', { headers: { 'x-forwarded-for': 'spoof, 203.0.113.7, 10.0.0.1' } }));
    expect(seen).toBe('203.0.113.7');
  });

  it('cloudflare trust only reads cf-connecting-ip', async () => {
    let seen: string | undefined = 'unset';
    const { app } = harness(clientIp({ trust: 'cloudflare' }), (ctx) => {
      seen = getClientIp(ctx);
      return {};
    });
    await app.fetch(request('/', { headers: { 'x-forwarded-for': '198.51.100.1' } }));
    expect(seen).toBeUndefined();
  });

  it('throws at creation without a valid trust model', () => {
    // @ts-expect-error trust is required
    expect(() => clientIp({})).toThrow(TypeError);
    expect(() => clientIp({ trust: 'cloudflare', trustedHops: 2 })).toThrow(/trustedHops/);
    expect(() => clientIp({ trust: 'proxy', trustedHops: 0 })).toThrow(/trustedHops/);
  });

  it('feeds rateLimit through keyGenerator', async () => {
    const module = createModule('', { access: 'public' })
      .use(clientIp({ trust: 'cloudflare' }))
      .use(rateLimit({ windowMs: 1000, limit: 1, keyGenerator: getClientIp }))
      .get('/', { handler: () => ({}) });
    const app = createApp();
    app.register(module);
    const init = { headers: { 'cf-connecting-ip': '203.0.113.9' } };
    expect((await app.fetch(request('/', init))).status).toBe(200);
    expect((await app.fetch(request('/', init))).status).toBe(429);
  });
});

describe('ipAllow', () => {
  const allow = (headers: Record<string, string>, list: readonly string[]) => {
    const module = createModule('', { access: 'public' })
      .use(clientIp({ trust: 'cloudflare' }))
      .use(ipAllow({ allow: list }))
      .get('/', { handler: () => ({ ok: true }) });
    const app = createApp();
    app.register(module);
    return app.fetch(request('/', { headers }));
  };

  it('accepts IPv4 inside a CIDR and rejects outside with 403', async () => {
    expect((await allow({ 'cf-connecting-ip': '10.1.2.3' }, ['10.0.0.0/8'])).status).toBe(200);
    const denied = await allow({ 'cf-connecting-ip': '11.1.2.3' }, ['10.0.0.0/8', '192.168.1.10']);
    expect(denied.status).toBe(403);
    expect(denied.headers.get('content-type')).toContain('application/problem+json');
    expect(await denied.json()).toMatchObject({ status: 403, code: 'IP_FORBIDDEN' });
    expect((await allow({ 'cf-connecting-ip': '192.168.1.10' }, ['192.168.1.10'])).status).toBe(200);
  });

  it('matches IPv6 prefixes, compressed forms and IPv4-mapped addresses', async () => {
    expect((await allow({ 'cf-connecting-ip': '2001:db8::1' }, ['2001:db8::/32'])).status).toBe(200);
    expect((await allow({ 'cf-connecting-ip': '2001:db9::1' }, ['2001:db8::/32'])).status).toBe(403);
    expect((await allow({ 'cf-connecting-ip': '::ffff:10.0.0.5' }, ['10.0.0.0/24'])).status).toBe(200);
    expect((await allow({ 'cf-connecting-ip': '::1' }, ['::1/128'])).status).toBe(200);
  });

  it('denies requests without a resolved IP and garbage values', async () => {
    expect((await allow({}, ['0.0.0.0/0'])).status).toBe(403);
    expect((await allow({ 'cf-connecting-ip': 'not-an-ip' }, ['0.0.0.0/0'])).status).toBe(403);
  });

  it('validates the list at creation and needs clientIp registered first', async () => {
    expect(() => ipAllow({ allow: ['10.0.0.0/33'] })).toThrow(TypeError);
    expect(() => ipAllow({ allow: ['nope'] })).toThrow(TypeError);
    expect(() => ipAllow({ allow: [] })).toThrow(TypeError);
    const { app } = harness(ipAllow({ allow: ['10.0.0.0/8'] }));
    expect((await app.fetch(request('/'))).status).toBe(500);
  });
});
