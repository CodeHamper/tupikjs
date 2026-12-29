import { describe, expect, it } from 'vitest';
import { clientIp, getClientIp, ipAllow, rateLimit, resolveClientIp } from '../index.js';
import type { ClientIpOptions } from '../index.js';
import { harness, request } from './helpers.js';
import { createApp, createModule } from '@tupik/core';
import { parseIp } from '../ip.js';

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

describe('clientIp against forged headers', () => {
  const resolve = (headers: Record<string, string> | [string, string][], options: ClientIpOptions): string | undefined =>
    resolveClientIp(new Headers(headers), options);

  it('reads the entry of the outermost trusted proxy, whatever the client put before it', () => {
    const forged = ['', '1.1.1.1', '1.1.1.1, 2.2.2.2', 'unknown', ',,,', '127.0.0.1, ::1', 'a'.repeat(4000)];
    for (const sent of forged) {
      const prefix = sent === '' ? '' : sent + ', ';
      expect(resolve({ 'x-forwarded-for': prefix + '203.0.113.7' }, { trust: 'proxy' }), sent).toBe('203.0.113.7');
      expect(resolve({ 'x-forwarded-for': prefix + '203.0.113.7, 10.0.0.1' }, { trust: 'proxy', trustedHops: 2 }), sent).toBe('203.0.113.7');
      expect(resolve({ 'x-forwarded-for': prefix + '203.0.113.7,10.0.0.1 ,10.0.0.2' }, { trust: 'proxy', trustedHops: 3 }), sent).toBe('203.0.113.7');
    }
    // Two headers, the forged one first: `Headers` joins them in order.
    expect(resolve([['x-forwarded-for', '1.1.1.1'], ['x-forwarded-for', '203.0.113.7']], { trust: 'proxy' })).toBe('203.0.113.7');
  });

  it('gives no IP when the header has fewer entries than trusted hops', () => {
    expect(resolve({ 'x-forwarded-for': '1.1.1.1' }, { trust: 'proxy', trustedHops: 2 })).toBeUndefined();
    expect(resolve({ 'x-forwarded-for': '1.1.1.1, 2.2.2.2' }, { trust: 'proxy', trustedHops: Number.MAX_SAFE_INTEGER })).toBeUndefined();
    expect(resolve({ 'x-forwarded-for': '' }, { trust: 'proxy' })).toBeUndefined();
  });

  it('never reads a header the trust model does not name', () => {
    const others = { 'x-real-ip': '7.7.7.7', forwarded: 'for=7.7.7.7', 'true-client-ip': '7.7.7.7', 'x-client-ip': '7.7.7.7' };
    expect(resolve({ ...others, 'cf-connecting-ip': '7.7.7.7' }, { trust: 'proxy' })).toBeUndefined();
    expect(resolve({ ...others, 'x-forwarded-for': '7.7.7.7' }, { trust: 'cloudflare' })).toBeUndefined();
    expect(resolve({ ...others, 'x-forwarded-for': '203.0.113.7' }, { trust: 'proxy' })).toBe('203.0.113.7');
  });

  it('gives no IP for an entry that is not one, without looking at the next entry', () => {
    for (const entry of ['unknown', '_hidden', 'example.com', '999.1.1.1', '1.2.3', '1.2.3.4.5', '1.2.3.4:', '1.2.3.4:x', '[::1', '::1]', '[1.2.3.4.5]:1', '<script>', '1.2.3.4 5.6.7.8']) {
      expect(resolve({ 'x-forwarded-for': '1.1.1.1, ' + entry }, { trust: 'proxy' }), entry).toBeUndefined();
      expect(resolve({ 'cf-connecting-ip': entry }, { trust: 'cloudflare' }), entry).toBeUndefined();
    }
  });

  it('drops the port some proxies add, so that a new connection is not a new client', async () => {
    const cases = { '203.0.113.7:51234': '203.0.113.7', '[2001:db8::1]:443': '2001:db8::1', '[2001:db8::1]': '2001:db8::1', '2001:db8::1': '2001:db8::1' };
    for (const [entry, address] of Object.entries(cases)) {
      expect(resolve({ 'x-forwarded-for': entry }, { trust: 'proxy' })).toBe(address);
    }
    const { app } = harness(rateLimit({ windowMs: 1000, limit: 1, trust: 'proxy' }));
    const from = (port: number) => app.fetch(request('/', { headers: { 'x-forwarded-for': '203.0.113.7:' + port } }));
    expect((await from(50001)).status).toBe(200);
    expect((await from(50002)).status).toBe(429);
  });

  it('gives one client one key: the IPv4 of a mapped address, and no IPv6 zone', async () => {
    const cases = {
      '::ffff:198.51.100.1': '198.51.100.1', '::FFFF:c633:6401': '198.51.100.1', '[::ffff:198.51.100.1]:443': '198.51.100.1',
      'fe80::1%eth0': 'fe80::1', '[fe80::1%eth0]:443': 'fe80::1', '::1%<script>alert(1)</script>': '::1', '::ffff:198.51.100.1%1': '198.51.100.1',
    };
    for (const [entry, address] of Object.entries(cases)) {
      expect(resolve({ 'x-forwarded-for': entry }, { trust: 'proxy' }), entry).toBe(address);
    }
    const { app } = harness(rateLimit({ windowMs: 60_000, limit: 1, trust: 'proxy' }));
    const from = (entry: string) => app.fetch(request('/', { headers: { 'x-forwarded-for': entry } }));
    expect((await from('::ffff:198.51.100.1')).status).toBe(200);
    expect((await from('198.51.100.1')).status).toBe(429);
  });

  it('does not count an entry that is not an IP by default, and refuses it with onMissingKey: reject', async () => {
    const send = (app: { fetch(request: Request): Promise<Response> }) => app.fetch(request('/', { headers: { 'x-forwarded-for': 'unknown' } }));
    const allowed = harness(rateLimit({ windowMs: 60_000, limit: 1, trust: 'proxy' }));
    expect([(await send(allowed.app)).status, (await send(allowed.app)).status]).toEqual([200, 200]);
    const rejected = harness(rateLimit({ windowMs: 60_000, limit: 1, trust: 'proxy', onMissingKey: 'reject' }));
    expect((await send(rejected.app)).status).toBe(400);
  });

  it('refuses every trustedHops that is not an integer >= 1, in clientIp and in rateLimit', () => {
    for (const value of [0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, '1', '2', true, null, [1], () => 1]) {
      const trustedHops = value as number;
      expect(() => clientIp({ trust: 'proxy', trustedHops }), String(value)).toThrow(/clientIp: trustedHops must be an integer >= 1/);
      expect(() => rateLimit({ windowMs: 1, limit: 1, trust: 'proxy', trustedHops }), String(value)).toThrow(/rateLimit: trustedHops must be an integer >= 1/);
    }
    for (const trust of [true, 1, '', 'Proxy', 'loopback', null]) {
      expect(() => clientIp({ trust: trust as unknown as 'proxy' }), String(trust)).toThrow(/trust must be/);
    }
  });

  it('keeps a request without an IP out of an allowlist, and out of a limiter set to reject', async () => {
    const module = createModule('', { access: 'public' })
      .use(clientIp({ trust: 'proxy', trustedHops: 2 }))
      .use(ipAllow({ allow: ['0.0.0.0/0', '::/0'] }))
      .get('/', { handler: () => ({}) });
    const app = createApp().register(module);
    // It skipped the outer proxy, so its only entry is the one the client could choose.
    expect((await app.fetch(request('/', { headers: { 'x-forwarded-for': '10.0.0.1', 'x-real-ip': '10.0.0.1' } }))).status).toBe(403);
    const limited = harness(rateLimit({ windowMs: 1000, limit: 1, trust: 'proxy', trustedHops: 2, onMissingKey: 'reject' }));
    expect((await limited.app.fetch(request('/', { headers: { 'x-forwarded-for': '10.0.0.1' } }))).status).toBe(400);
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
    expect(() => ipAllow({ allow: ['10.0.0.0/8', '38.6.71.0::/32'] })).toThrow(/^ipAllow: invalid address or CIDR range "38\.6\.71\.0::\/32"$/);
    expect(() => ipAllow({ allow: ['nope'] })).toThrow(/^ipAllow: invalid address/);
    expect(() => ipAllow({ allow: [] })).toThrow(TypeError);
    const { app } = harness(ipAllow({ allow: ['10.0.0.0/8'] }));
    expect((await app.fetch(request('/'))).status).toBe(500);
  });
});


describe('parseIp', () => {
  it('strips an IPv6 zone at the first percent sign', () => {
    const plain = parseIp('fe80::1');
    expect(plain).toBeDefined();
    expect(parseIp('fe80::1%eth0')).toEqual(plain);
    expect(parseIp('fe80::1%eth0\nignored')).toEqual(plain);
    expect(parseIp('fe80::1%eth0%eth1')).toEqual(plain);
    expect(parseIp('fe80::1%')).toEqual(plain);
    expect(parseIp('fe80::1')).toEqual(plain);
  });

  it('keeps IPv4 without a colon on the IPv4 path and unmaps IPv4-mapped IPv6', () => {
    expect(parseIp('192.0.2.1')).toEqual(new Uint8Array([192, 0, 2, 1]));
    expect(parseIp('192.0.2.1%eth0')).toBeUndefined();
    expect(parseIp('::ffff:192.0.2.1')).toEqual(new Uint8Array([192, 0, 2, 1]));
    expect(parseIp('::ffff:192.0.2.1%1')).toEqual(new Uint8Array([192, 0, 2, 1]));
  });

  it('handles a long hostile zone without backtracking', () => {
    const hostile = 'fe80::1' + '%'.repeat(20_000) + '\nignored';
    const expected = parseIp('fe80::1');
    const started = performance.now();
    expect(parseIp(hostile)).toEqual(expected);
    expect(performance.now() - started).toBeLessThan(100);
  });
});
