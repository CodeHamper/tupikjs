import { createApp, createModule } from '@tupik/core';
import { idempotency, rateLimit } from '@tupik/middleware';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fromIoredis, fromNodeRedis, RedisRateLimitStore, RedisSessionStore, RedisTtlStore } from '../index.js';
import type { RedisCommands, RedisSource } from '../index.js';
import { backends, freshPrefix } from './backends.js';
import type { Backend } from './backends.js';

const Stores = [RedisTtlStore, RedisRateLimitStore, RedisSessionStore] as const;

/** A client that records the commands and answers `reply`. */
function recorder(reply: unknown = null): RedisCommands & { readonly calls: string[][] } {
  const calls: string[][] = [];
  return { calls, command: async (args) => (calls.push(args), reply) };
}

describe('commands', () => {
  it('name one key, with the prefix, and carry values as arguments, never inside a script', async () => {
    const client = recorder([1, 2]);
    const ttl = new RedisTtlStore({ client });
    await ttl.get('KEY');
    await ttl.add('KEY', 'VALUE', 1);
    await ttl.set('KEY', 'VALUE', 1);
    await ttl.setIf('KEY', 'VALUE', 'VALUE', 1);
    await ttl.deleteIf('KEY', 'VALUE');
    await ttl.delete('KEY');
    const limits = new RedisRateLimitStore({ client });
    await limits.get('KEY');
    await limits.increment('KEY', 1);
    expect(client.calls.map(([name, first]) => (name === 'EVAL' ? name : `${name} ${first}`))).toEqual([
      'GET tupik:kv:KEY', 'SET tupik:kv:KEY', 'SET tupik:kv:KEY', 'EVAL', 'EVAL', 'DEL tupik:kv:KEY', 'HMGET tupik:rl:KEY', 'EVAL',
    ]);
    for (const [name, source, keys, key] of client.calls) {
      if (name !== 'EVAL') continue;
      expect([keys, key?.slice(-4)]).toEqual(['1', ':KEY']);
      expect(source).not.toMatch(/KEY\b|VALUE/);
    }
  });

  it('send an expiry of whole milliseconds, at least 1: Redis refuses 0 and fractions', async () => {
    const client = recorder();
    const store = new RedisTtlStore({ client });
    for (const ttlMs of [0, -5, 0.2, 1.5, 60_000]) await store.set('k', 1, ttlMs);
    expect(client.calls.map((args) => args.at(-1))).toEqual(['1', '1', '1', '2', '60000']);
  });

  it('errors of the client go up as they are', async () => {
    const error = new Error('Connection is closed.');
    const client: RedisCommands = { command: () => Promise.reject(error) };
    await expect(new RedisTtlStore({ client }).add('k', 1, 1)).rejects.toBe(error);
    await expect(new RedisRateLimitStore({ client }).increment('k', 1)).rejects.toBe(error);
  });

  it('read a reply of any client: text for numbers, undefined for null, garbage as absent', async () => {
    expect(await new RedisRateLimitStore({ client: recorder(['3', '1700000000123']) }).increment('k', 1)).toEqual({ count: 3, resetAt: 1_700_000_000_123 });
    for (const reply of [null, [], [null, null], ['1', null]]) {
      expect(await new RedisRateLimitStore({ client: recorder(reply) }).get('k')).toBeUndefined();
      await expect(new RedisRateLimitStore({ client: recorder(reply) }).increment('k', 1)).rejects.toThrow(/no counter/);
    }
    expect(await new RedisTtlStore({ client: recorder('not json') }).get('k')).toBeUndefined();
    expect(await new RedisTtlStore({ client: recorder(undefined) }).get('k')).toBeUndefined();
    expect(await new RedisTtlStore({ client: recorder(undefined) }).add('k', 1, 1)).toBe(false);
  });
});

describe('client', () => {
  it('is required, and a source without a client for the request says so', async () => {
    for (const Store of Stores) expect(() => new Store({} as never)).toThrow(/client is required/);
    await expect(new RedisTtlStore({ client: () => undefined }).get('k', { env: {} })).rejects.toThrow(/RedisTtlStore: no Redis client/);
  });

  it('passed without its wrapper gets an error that names the wrappers', async () => {
    const raw = { call: async () => null, sendCommand: async () => null } as unknown as RedisSource;
    await expect(new RedisRateLimitStore({ client: raw }).get('k')).rejects.toThrow(/fromIoredis\(\) or fromNodeRedis\(\)/);
  });

  it('comes from the env of the request', async () => {
    const [first, second] = [recorder(), recorder()];
    const store = new RedisTtlStore({ client: (env) => (env as { REDIS: RedisCommands }).REDIS });
    await store.get('k', { env: { REDIS: first } });
    await store.set('k', 1, 1, { env: { REDIS: second } });
    await store.deleteIf('k', 1, { env: { REDIS: second } });
    expect([first.calls.length, second.calls.length]).toEqual([1, 2]);
  });

  it('the wrappers pass the command on', async () => {
    const calls: unknown[] = [];
    await fromIoredis({ call: async (...args) => calls.push(args) }).command(['GET', 'k']);
    await fromIoredis({ call: async (...args) => calls.push(args) }).command([]);
    await fromNodeRedis({ sendCommand: async (args) => calls.push(args) }).command(['GET', 'k']);
    expect(calls).toEqual([['GET', 'k'], [''], ['GET', 'k']]);
  });
});

describe.each(backends)('two instances of an app on %s', (_name, open) => {
  let backend: Backend;
  beforeAll(async () => {
    backend = await open();
  });
  afterAll(() => backend.close());

  it('share rate limits and idempotency keys', async () => {
    const [limits, keys] = [freshPrefix(), freshPrefix()];
    let runs = 0;
    const instance = () => {
      const app = createApp().register(
        createModule('', { access: 'public' })
          .use(rateLimit({ windowMs: 60_000, limit: 3, keyGenerator: () => 'client', store: new RedisRateLimitStore({ client: backend.client, prefix: limits }) }))
          .use(idempotency({ store: new RedisTtlStore({ client: backend.client, prefix: keys }), principal: false }))
          .post('/pay', { handler: () => ({ run: (runs += 1) }) }),
      );
      return () => app.fetch(new Request('https://t.example/pay', { method: 'POST', body: '{}', headers: { 'idempotency-key': 'k' } }));
    };
    const [a, b] = [instance(), instance()];
    expect(await (await a()).json()).toEqual({ run: 1 });
    const replay = await b();
    expect(replay.headers.get('idempotent-replayed')).toBe('true');
    expect((await a()).status).toBe(200);
    const refused = await b();
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(50);
    expect(Number(refused.headers.get('retry-after'))).toBeLessThanOrEqual(60);
    expect(runs).toBe(1);
  });

  it('every key has an expiry', async () => {
    const [ttl, limit] = [freshPrefix(), freshPrefix()];
    const store = new RedisTtlStore({ client: backend.client, prefix: ttl });
    await store.add('added', 1, 60_000);
    await store.set('set', 1, 60_000);
    await store.setIf('set', 1, 2, 60_000);
    await new RedisRateLimitStore({ client: backend.client, prefix: limit }).increment('k', 60_000);
    for (const key of [`${ttl}added`, `${ttl}set`, `${limit}k`]) {
      const left = Number(await backend.client.command(['PTTL', key]));
      expect(left).toBeGreaterThan(50_000);
      expect(left).toBeLessThanOrEqual(60_000);
    }
  });
});
