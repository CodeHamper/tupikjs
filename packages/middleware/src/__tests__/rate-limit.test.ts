import { describe, expect, it } from 'vitest';
import { MemoryStore, rateLimit } from '../rate-limit.js';
import { resolveClientIp } from '../client-ip.js';
import type { RateLimitStore } from '../rate-limit.js';
import { harness, request } from './helpers.js';

function fromIp(ip: string): Request {
  return request('/', { headers: { 'x-forwarded-for': ip + ', 10.0.0.1' } });
}

describe('rateLimit', () => {
  it('lets requests through under the limit and sets ratelimit headers', async () => {
    let now = 1_000_000;
    const store = new MemoryStore({ now: () => now });
    const { app, calls } = harness(rateLimit({ windowMs: 60_000, limit: 2, store, trust: 'proxy', trustedHops: 2 }));

    const first = await app.fetch(fromIp('1.1.1.1'));
    expect(first.status).toBe(200);
    expect(first.headers.get('ratelimit-limit')).toBe('2');
    expect(first.headers.get('ratelimit-remaining')).toBe('1');
    expect(first.headers.get('ratelimit-reset')).toBe('60');

    now += 30_000;
    const second = await app.fetch(fromIp('1.1.1.1'));
    expect(second.status).toBe(200);
    expect(second.headers.get('ratelimit-remaining')).toBe('0');
    expect(second.headers.get('ratelimit-reset')).toBe('30');
    expect(calls()).toBe(2);
  });

  it('answers 429 JSON with retry-after once the limit is exceeded, without calling the handler', async () => {
    let now = 0;
    const store = new MemoryStore({ now: () => now });
    const { app, calls } = harness(rateLimit({ windowMs: 10_000, limit: 1, store, trust: 'proxy', trustedHops: 2 }));

    await app.fetch(fromIp('2.2.2.2'));
    now = 2_500;
    const blocked = await app.fetch(fromIp('2.2.2.2'));

    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('content-type')).toContain('application/json');
    await expect(blocked.json()).resolves.toEqual({ code: 'RATE_LIMITED', message: 'Too many requests' });
    expect(blocked.headers.get('retry-after')).toBe('8');
    expect(blocked.headers.get('ratelimit-remaining')).toBe('0');
    expect(calls()).toBe(1);
  });

  it('counts each client key separately', async () => {
    const { app } = harness(rateLimit({ windowMs: 60_000, limit: 1, trust: 'proxy', trustedHops: 2 }));

    expect((await app.fetch(fromIp('3.3.3.3'))).status).toBe(200);
    expect((await app.fetch(fromIp('4.4.4.4'))).status).toBe(200);
    expect((await app.fetch(fromIp('3.3.3.3'))).status).toBe(429);
  });

  it('starts a new window after resetAt', async () => {
    let now = 0;
    const store = new MemoryStore({ now: () => now });
    const { app } = harness(rateLimit({ windowMs: 1_000, limit: 1, store, trust: 'proxy', trustedHops: 2 }));

    expect((await app.fetch(fromIp('5.5.5.5'))).status).toBe(200);
    expect((await app.fetch(fromIp('5.5.5.5'))).status).toBe(429);
    now = 1_000;
    expect((await app.fetch(fromIp('5.5.5.5'))).status).toBe(200);
  });

  it('omits headers when headers is false', async () => {
    const { app } = harness(rateLimit({ windowMs: 60_000, limit: 1, headers: false, trust: 'proxy', trustedHops: 2 }));

    const ok = await app.fetch(fromIp('6.6.6.6'));
    expect(ok.headers.has('ratelimit-limit')).toBe(false);
    const blocked = await app.fetch(fromIp('6.6.6.6'));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.has('retry-after')).toBe(false);
    expect(blocked.headers.has('ratelimit-remaining')).toBe(false);
  });

  it('uses a custom key generator and an async store', async () => {
    const keys: string[] = [];
    const counts = new Map<string, number>();
    const store: RateLimitStore = {
      get: async (key) => {
        const count = counts.get(key);
        return count === undefined ? undefined : { count, resetAt: Date.now() + 1_000 };
      },
      increment: async (key) => {
        keys.push(key);
        const count = (counts.get(key) ?? 0) + 1;
        counts.set(key, count);
        return { count, resetAt: Date.now() + 1_000 };
      },
    };
    const { app } = harness(
      rateLimit({ windowMs: 1_000, limit: 5, store, keyGenerator: (ctx) => ctx.req.headers.get('x-api-key') ?? 'anon' }),
    );

    await app.fetch(request('/', { headers: { 'x-api-key': 'k1' } }));
    await app.fetch(request('/'));
    expect(keys).toEqual(['k1', 'anon']);
  });

  it('adds headers to a raw Response returned by the handler', async () => {
    const { app } = harness(rateLimit({ windowMs: 60_000, limit: 3, trust: 'proxy', trustedHops: 2 }), () => new Response('raw'));
    const response = await app.fetch(fromIp('7.7.7.7'));

    expect(response.headers.get('ratelimit-remaining')).toBe('2');
  });
});

describe('resolveClientIp', () => {
  function ip(headers: Record<string, string>, trust: 'cloudflare' | 'proxy', trustedHops?: number): string | undefined {
    return resolveClientIp(request('/', { headers }).headers, trustedHops === undefined ? { trust } : { trust, trustedHops });
  }

  it("trust 'cloudflare' reads only cf-connecting-ip", () => {
    expect(ip({ 'cf-connecting-ip': ' 9.9.9.9 ', 'x-forwarded-for': '8.8.8.8' }, 'cloudflare')).toBe('9.9.9.9');
    expect(ip({ 'x-forwarded-for': '8.8.8.8', 'x-real-ip': '7.7.7.7' }, 'cloudflare')).toBeUndefined();
  });

  it("trust 'proxy' picks the x-forwarded-for entry added by the outermost trusted hop (from the right)", () => {
    const spoofed = { 'x-forwarded-for': '6.6.6.6, 1.2.3.4, 10.0.0.1', 'x-real-ip': '7.7.7.7' };
    expect(ip(spoofed, 'proxy')).toBe('10.0.0.1');
    expect(ip(spoofed, 'proxy', 2)).toBe('1.2.3.4');
    expect(ip({ 'x-forwarded-for': '1.2.3.4' }, 'proxy', 2)).toBeUndefined();
    expect(ip({ 'x-forwarded-for': ' , ' }, 'proxy')).toBeUndefined();
    expect(ip({ 'x-real-ip': '7.7.7.7', 'cf-connecting-ip': '9.9.9.9' }, 'proxy')).toBeUndefined();
  });
});

describe('rateLimit key resolution', () => {
  it('throws at creation when neither trust nor keyGenerator is chosen', () => {
    expect(() => rateLimit({ windowMs: 1_000, limit: 1 })).toThrow(/trust: 'cloudflare'.*trust: 'proxy'.*keyGenerator/s);
  });

  it('rejects trust together with keyGenerator and an invalid trustedHops', () => {
    expect(() => rateLimit({ windowMs: 1_000, limit: 1, trust: 'cloudflare', keyGenerator: () => 'k' })).toThrow(TypeError);
    expect(() => rateLimit({ windowMs: 1_000, limit: 1, trust: 'proxy', trustedHops: 0 })).toThrow(TypeError);
    expect(() => rateLimit({ windowMs: 1_000, limit: 1, trust: 'cloudflare', trustedHops: 1 })).toThrow(TypeError);
  });

  it('ignores spoofed proxy headers with trust cloudflare', async () => {
    const { app } = harness(rateLimit({ windowMs: 60_000, limit: 1, trust: 'cloudflare' }));
    const from = (cf: string, xff: string): Request => request('/', { headers: { 'cf-connecting-ip': cf, 'x-forwarded-for': xff } });
    expect((await app.fetch(from('1.1.1.1', '2.2.2.2'))).status).toBe(200);
    expect((await app.fetch(from('1.1.1.1', '3.3.3.3'))).status).toBe(429);
  });

  it('lets a keyless request through uncounted by default, without a shared bucket', async () => {
    const { app, calls } = harness(rateLimit({ windowMs: 60_000, limit: 1, trust: 'cloudflare' }));
    for (let i = 0; i < 3; i += 1) {
      const response = await app.fetch(request('/'));
      expect(response.status).toBe(200);
      expect(response.headers.has('ratelimit-limit')).toBe(false);
    }
    expect(calls()).toBe(3);
  });

  it('passes a network-error response (status 0) through without a 500', async () => {
    const { app } = harness(rateLimit({ windowMs: 60_000, limit: 3, trust: 'proxy', trustedHops: 2 }), () => Response.error());
    const response = await app.fetch(request('/', { headers: { 'x-forwarded-for': '203.0.113.9, 10.0.0.1' } }));
    expect(response.type).toBe('error');
  });

  it("onMissingKey 'reject' answers 400 CLIENT_KEY_MISSING", async () => {
    const { app, calls } = harness(rateLimit({ windowMs: 60_000, limit: 1, trust: 'cloudflare', onMissingKey: 'reject' }));
    const response = await app.fetch(request('/'));
    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toEqual({ code: 'CLIENT_KEY_MISSING', message: 'Could not identify the client' });
    expect(calls()).toBe(0);
  });

  it('onMissingKey callback may answer or let the request continue', async () => {
    let answer: Response | undefined = new Response('blocked', { status: 403 });
    const seen: string[] = [];
    const { app, calls } = harness(
      rateLimit({
        windowMs: 60_000,
        limit: 1,
        keyGenerator: () => undefined,
        onMissingKey: (ctx) => {
          seen.push(ctx.req.method);
          return answer;
        },
      }),
    );
    expect((await app.fetch(request('/'))).status).toBe(403);
    answer = undefined;
    expect((await app.fetch(request('/'))).status).toBe(200);
    expect(seen).toEqual(['GET', 'GET']);
    expect(calls()).toBe(1);
  });
});

describe('MemoryStore', () => {
  it('reports entries, expires them and sweeps stale keys', async () => {
    let now = 0;
    const store = new MemoryStore({ now: () => now, sweepIntervalMs: 100 });

    expect(store.get('a')).toBeUndefined();
    expect(store.increment('a', 50)).toEqual({ count: 1, resetAt: 50 });
    expect(store.increment('a', 50)).toEqual({ count: 2, resetAt: 50 });
    expect(store.get('a')).toEqual({ count: 2, resetAt: 50 });
    store.increment('b', 1_000);
    expect(store.size).toBe(2);

    now = 60;
    expect(store.get('a')).toBeUndefined();

    now = 200;
    store.increment('c', 1_000);
    expect(store.size).toBe(2);
    expect(store.get('b')).toEqual({ count: 1, resetAt: 1_000 });
  });

  it('bounds key growth with optional maxEntries, without evicting a live key', () => {
    const store = new MemoryStore({ maxEntries: 2, now: () => 0 });

    store.increment('a', 1_000);
    store.increment('b', 1_000);
    expect(store.size).toBe(2);

    // re-incrementing an existing key never grows the map
    store.increment('a', 1_000);
    expect(store.size).toBe(2);
    expect(store.get('a')).toEqual({ count: 2, resetAt: 1_000 });

    // a new key at capacity is limited at once and stored nowhere: 'a' and 'b' keep their counters
    expect(store.increment('c', 1_000)).toEqual({ count: 0, resetAt: 1_000, limited: true });
    expect(store.size).toBe(2);
    expect(store.get('c')).toBeUndefined();
    expect(store.get('a')).toEqual({ count: 2, resetAt: 1_000 });
    expect(store.get('b')).toEqual({ count: 1, resetAt: 1_000 });
  });

  it('frees a slot when a live key expires, and an expired key is renewed in place at capacity', () => {
    let now = 0;
    const store = new MemoryStore({ maxEntries: 1, now: () => now, sweepIntervalMs: 10_000 });
    store.increment('a', 1_000);
    expect(store.increment('b', 1_000).limited).toBe(true);
    now = 1_000;
    // 'a' expired: its own key comes back fresh without needing another slot
    expect(store.increment('a', 1_000)).toEqual({ count: 1, resetAt: 2_000 });
    expect(store.size).toBe(1);
  });

  it('answers a new key at capacity with 429 through rateLimit, with no remaining header', async () => {
    const store = new MemoryStore({ maxEntries: 1, now: () => 0 });
    const { app } = harness(rateLimit({ windowMs: 60_000, limit: 5, store, trust: 'proxy', trustedHops: 2 }));
    expect((await app.fetch(fromIp('1.1.1.1'))).status).toBe(200);
    const refused = await app.fetch(fromIp('2.2.2.2'));
    expect(refused.status).toBe(429);
    expect(refused.headers.get('ratelimit-remaining')).toBeNull();
    expect(refused.headers.get('retry-after')).toBe('60');
  });

  it('bounds key growth by default (100 000 live keys, then new keys are limited)', () => {
    const store = new MemoryStore({ now: () => 0 });
    for (let i = 0; i < 100_000; i++) store.increment('k' + i, 1_000);
    expect(store.size).toBe(100_000);
    expect(store.increment('k100000', 1_000).limited).toBe(true);
    expect(store.get('k0')?.count).toBe(1);
    expect(store.size).toBe(100_000);
  });

  it('allows unbounded growth only when maxEntries is Infinity explicitly', () => {
    const store = new MemoryStore({ now: () => 0, maxEntries: Number.POSITIVE_INFINITY });
    for (let i = 0; i < 100; i++) store.increment('k' + i, 1_000);
    expect(store.size).toBe(100);
  });

  it('defaults to Date.now', () => {
    const store = new MemoryStore();
    const entry = store.increment('k', 5_000);
    expect(entry.resetAt).toBeGreaterThan(Date.now());
  });
});
