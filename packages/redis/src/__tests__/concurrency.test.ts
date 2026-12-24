import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RedisRateLimitStore, RedisTtlStore } from '../index.js';
import { freshPrefix, ioredis, nodeRedis, SERVER_URL } from './backends.js';
import type { Backend } from './backends.js';

/** What needs several connections: skipped without `TUPIK_REDIS_URL`. */
describe.skipIf(SERVER_URL === undefined)('with 10 connections of two clients to a server', { timeout: 60_000 }, () => {
  let connections: Backend[] = [];
  beforeAll(async () => {
    connections = await Promise.all(Array.from({ length: 10 }, (_, index) => (index % 2 === 0 ? ioredis() : nodeRedis(3))));
  });
  afterAll(() => Promise.all(connections.map((each) => each.close())));

  /** `count` calls, spread over a store per connection. */
  const spread = <S, T>(stores: readonly S[], count: number, run: (store: S, index: number) => Promise<T>): Promise<T[]> =>
    Promise.all(Array.from({ length: count }, (_, index) => run(stores[index % stores.length] as S, index)));

  it('gives an absent and a compared key to one of 40 callers, 50 times over', async () => {
    const prefix = freshPrefix();
    const stores = connections.map(({ client }) => new RedisTtlStore({ client, prefix }));
    for (let round = 0; round < 50; round += 1) {
      const key = `k${round}`;
      const claims = await spread(stores, 40, (store, index) => store.add(key, index, 60_000));
      expect(claims.filter(Boolean)).toHaveLength(1);
      const owner = claims.indexOf(true);
      expect(await stores[0]?.get(key)).toBe(owner);
      const finished = await spread(stores, 40, (store, index) => (index % 2 === 0 ? store.setIf(key, owner, 'done', 60_000) : store.deleteIf(key, owner)));
      expect(finished.filter(Boolean)).toHaveLength(1);
    }
  });

  it('counts 10000 concurrent hits of one key exactly, in one window', async () => {
    const prefix = freshPrefix();
    const stores = connections.map(({ client }) => new RedisRateLimitStore({ client, prefix }));
    const entries = await spread(stores, 10_000, (store) => store.increment('hot', 60_000));
    expect(new Set(entries.map((entry) => entry.count)).size).toBe(10_000);
    expect(new Set(entries.map((entry) => entry.resetAt)).size).toBe(1);
    expect((await stores[0]?.get('hot'))?.count).toBe(10_000);
  });

  it('loses no hit when windows end under load', async () => {
    const prefix = freshPrefix();
    const stores = connections.map(({ client }) => new RedisRateLimitStore({ client, prefix }));
    const last = new Map<number, number>();
    let hits = 0;
    const until = Date.now() + 1_000;
    while (Date.now() < until) {
      for (const { count, resetAt } of await spread(stores, 100, (store) => store.increment('k', 50))) {
        hits += 1;
        last.set(resetAt, Math.max(last.get(resetAt) ?? 0, count));
      }
    }
    expect(last.size).toBeGreaterThan(5);
    expect([...last.values()].reduce((sum, count) => sum + count, 0)).toBe(hits);
  });
});
