import { createApp, createModule } from '@tupik/core';
import { describe, expect, it } from 'vitest';
import {
  CloudflareRateLimitStore,
  DurableObjectRateLimitStore,
  RateLimitDurableObject,
  rateLimit,
} from '../index.js';
import type { DurableObjectNamespaceLike, DurableObjectStorageLike, RateLimitBindingLike } from '../index.js';
import { request } from './helpers.js';

/** In-memory fake of the Durable Object storage subset the counter uses. */
class FakeStorage implements DurableObjectStorageLike {
  readonly data = new Map<string, unknown>();
  alarm: number | null = null;

  async get<T>(key: string): Promise<T | undefined> {
    // The fake only ever stores what the counter put under the same key.
    return this.data.get(key) as T | undefined;
  }
  async put<T>(key: string, value: T): Promise<void> {
    this.data.set(key, structuredClone(value));
  }
  async delete(key: string): Promise<boolean> {
    return this.data.delete(key);
  }
  async list<T>(options: { prefix?: string } = {}): Promise<Map<string, T>> {
    const out = new Map<string, T>();
    for (const [key, value] of this.data) {
      // Same as `get`: values were written by the counter itself.
      if (key.startsWith(options.prefix ?? '')) out.set(key, value as T);
    }
    return out;
  }
  async getAlarm(): Promise<number | null> {
    return this.alarm;
  }
  async setAlarm(time: number): Promise<void> {
    this.alarm = time;
  }
}

/** Fake namespace: one object per name, created on first use (as `idFromName` + `get`). */
function fakeNamespace(now: () => number): {
  namespace: DurableObjectNamespaceLike<string>;
  objects: Map<string, { object: RateLimitDurableObject; storage: FakeStorage }>;
} {
  const objects = new Map<string, { object: RateLimitDurableObject; storage: FakeStorage }>();
  const namespace: DurableObjectNamespaceLike<string> = {
    idFromName: (name) => name,
    get: (id) => ({
      fetch: (req) => {
        let entry = objects.get(id);
        if (entry === undefined) {
          const storage = new FakeStorage();
          entry = { object: new RateLimitDurableObject({ storage }, undefined, { now }), storage };
          objects.set(id, entry);
        }
        return entry.object.fetch(req);
      },
    }),
  };
  return { namespace, objects };
}

function appWith(middleware: ReturnType<typeof rateLimit>, env: unknown): (req: Request) => Promise<Response> {
  const app = createApp();
  app.register(createModule('', { access: 'public' }).use(middleware).get('/', { handler: () => ({ ok: true }) }));
  return (req) => app.fetch(req, env);
}

const fromIp = (ip: string): Request => request('/', { headers: { 'cf-connecting-ip': ip } });

describe('CloudflareRateLimitStore', () => {
  it('delegates to the binding resolved from env and omits ratelimit-remaining', async () => {
    const seen: string[] = [];
    let allow = true;
    const binding: RateLimitBindingLike = {
      limit: async ({ key }) => {
        seen.push(key);
        return { success: allow };
      },
    };
    const store = new CloudflareRateLimitStore({ binding: (env) => (env as { LIMITER?: RateLimitBindingLike }).LIMITER });
    const fetch = appWith(rateLimit({ windowMs: 60_000, limit: 10, trust: 'cloudflare', store }), { LIMITER: binding });

    const ok = await fetch(fromIp('1.1.1.1'));
    expect(ok.status).toBe(200);
    expect(ok.headers.get('ratelimit-limit')).toBe('10');
    expect(ok.headers.has('ratelimit-remaining')).toBe(false);

    allow = false;
    const blocked = await fetch(fromIp('1.1.1.1'));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toBe('60');
    expect(seen).toEqual(['1.1.1.1', '1.1.1.1']);
    expect(store.get()).toBeUndefined();
  });

  it('accepts the binding object directly and fails loudly when env lacks it', async () => {
    const direct = new CloudflareRateLimitStore({ binding: { limit: async () => ({ success: true }) } });
    await expect(direct.increment('k', 1_000)).resolves.toMatchObject({ limited: false });

    const missing = new CloudflareRateLimitStore({ binding: () => undefined });
    await expect(missing.increment('k', 1_000, { env: {} })).rejects.toThrow(/binding/);
  });
});

describe('RateLimitDurableObject + DurableObjectRateLimitStore', () => {
  it('counts atomically inside the object and shares the window across isolates', async () => {
    let now = 1_000;
    const { namespace } = fakeNamespace(() => now);
    const env = { RL: namespace };
    const isolateA = appWith(
      rateLimit({ windowMs: 10_000, limit: 2, trust: 'cloudflare', store: new DurableObjectRateLimitStore({ namespace: (e) => (e as typeof env).RL, now: () => now }) }),
      env,
    );
    const isolateB = appWith(
      rateLimit({ windowMs: 10_000, limit: 2, trust: 'cloudflare', store: new DurableObjectRateLimitStore({ namespace, now: () => now }) }),
      env,
    );

    expect((await isolateA(fromIp('2.2.2.2'))).headers.get('ratelimit-remaining')).toBe('1');
    expect((await isolateB(fromIp('2.2.2.2'))).headers.get('ratelimit-remaining')).toBe('0');
    const blocked = await isolateA(fromIp('2.2.2.2'));
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toBe('10');

    now = 11_000;
    expect((await isolateB(fromIp('2.2.2.2'))).status).toBe(200);
  });

  it('serves concurrent increments without losing hits', async () => {
    const { namespace } = fakeNamespace(() => 0);
    const store = new DurableObjectRateLimitStore({ namespace, now: () => 0 });
    const results = await Promise.all(Array.from({ length: 5 }, () => store.increment('k', 1_000)));
    expect(results.map((entry) => entry.count).sort()).toEqual([1, 2, 3, 4, 5]);
    await expect(store.get('k')).resolves.toEqual({ count: 5, resetAt: 1_000 });
    await expect(store.get('other')).resolves.toBeUndefined();
  });

  it('uses one object per key by default and a fixed number of shards when asked', async () => {
    const perKey = fakeNamespace(() => 0);
    const unsharded = new DurableObjectRateLimitStore({ namespace: perKey.namespace });
    for (const key of ['a', 'b', 'c', 'd']) await unsharded.increment(key, 1_000);
    expect(perKey.objects.size).toBe(4);

    const sharded = fakeNamespace(() => 0);
    const store = new DurableObjectRateLimitStore({ namespace: sharded.namespace, shards: 2 });
    for (let i = 0; i < 50; i += 1) await store.increment('ip-' + i, 1_000);
    expect([...sharded.objects.keys()].sort()).toEqual(['rate-limit:shard:0', 'rate-limit:shard:1']);
    // The same key always lands on the same shard.
    await store.increment('ip-7', 1_000);
    await expect(store.get('ip-7')).resolves.toMatchObject({ count: 2 });
    expect(() => new DurableObjectRateLimitStore({ namespace: sharded.namespace, shards: 0 })).toThrow(TypeError);
  });

  it('arms an alarm on the first window and sweeps expired counters', async () => {
    let now = 0;
    const storage = new FakeStorage();
    const object = new RateLimitDurableObject({ storage }, undefined, { now: () => now, cleanupIntervalMs: 500 });
    const call = (path: string, body: unknown): Promise<Response> =>
      object.fetch(new Request('https://rate-limit' + path, { method: 'POST', body: JSON.stringify(body) }));

    await call('/increment', { key: 'short', windowMs: 100 });
    await call('/increment', { key: 'long', windowMs: 10_000 });
    expect(storage.alarm).toBe(500);

    now = 600;
    await object.alarm();
    expect([...storage.data.keys()]).toEqual(['rl:long']);
    expect(storage.alarm).toBe(1_100);

    now = 20_000;
    storage.alarm = null;
    await object.alarm();
    expect(storage.data.size).toBe(0);
    expect(storage.alarm).toBeNull();
  });

  it('rejects malformed requests to the object and surfaces object errors in the store', async () => {
    const object = new RateLimitDurableObject({ storage: new FakeStorage() });
    const post = (path: string, body: string): Promise<Response> =>
      object.fetch(new Request('https://rate-limit' + path, { method: 'POST', body }));
    expect((await post('/increment', '{"key":1}')).status).toBe(400);
    expect((await post('/increment', 'not json')).status).toBe(400);
    expect((await post('/nope', '{"key":"k"}')).status).toBe(404);

    const broken = new DurableObjectRateLimitStore({
      namespace: { idFromName: (name: string) => name, get: () => ({ fetch: async () => new Response('x', { status: 500 }) }) },
    });
    await expect(broken.increment('k', 1_000)).rejects.toThrow(/500/);
  });
});
