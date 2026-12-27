import type { SessionRecord } from '@tupik/middleware';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { RedisRateLimitStore, RedisSessionStore, RedisTtlStore } from '../index.js';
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
    const start = Date.now();
    // For a second, and on a slow machine until enough windows ended.
    while (Date.now() < start + 1_000 || (last.size <= 5 && Date.now() < start + 30_000)) {
      for (const { count, resetAt } of await spread(stores, 100, (store) => store.increment('k', 50))) {
        hits += 1;
        last.set(resetAt, Math.max(last.get(resetAt) ?? 0, count));
      }
    }
    expect(last.size).toBeGreaterThan(5);
    expect([...last.values()].reduce((sum, count) => sum + count, 0)).toBe(hits);
  });

  it('sessions: a renewal keeps an update, a rotation happens once, and nothing survives a logout', async () => {
    const prefix = freshPrefix();
    const stores = connections.map(({ client }) => new RedisSessionStore({ client, prefix }));
    const [first] = stores as [RedisSessionStore];
    const now = Date.now();
    const record = (v: number, lineage: string): SessionRecord => ({ data: { v }, userId: 'u', lineage, createdAt: now, expiresAt: now + 60_000, absoluteExpiresAt: now + 600_000 });
    for (let round = 1; round <= 100; round += 1) {
      const lineage = `l${round}`;
      await first.set('k', record(0, lineage));
      await first.set('other', record(7, 'other'));
      const written = await spread(stores, 20, (store, index) => (index === 10 ? store.touch('k', record(round, lineage)) : store.extend('k', now + 90_000)));
      expect(written.every(Boolean)).toBe(true);
      expect((await first.get('k'))?.data).toEqual({ v: round });

      const [updated, ...moved] = await spread(stores, 10, async (store, index) =>
        index === 0 ? store.touch('k', record(-round, lineage)) : (await store.rotate('k', `n${index}`)) !== undefined,
      );
      const winners = moved.flatMap((won, index) => (won ? [`n${index + 1}`] : []));
      expect(winners).toHaveLength(1);
      const winner = winners[0] ?? '';
      expect((await first.get(winner))?.data).toEqual({ v: updated === true ? -round : round });

      // The logout still has the first key, and the session moves once more next to it.
      await spread(stores, 20, async (store, index) => {
        if (index === 10) await (round % 2 === 0 ? store.deleteByUser('u') : store.destroy('k', record(0, lineage)));
        else if (index % 3 === 0) await store.rotate(winner, 'next');
        else if (index % 3 === 1) await store.touch(winner, record(-1, lineage));
        else await store.extend('next', now + 90_000);
      });
      expect(await Promise.all(['k', winner, 'next'].map((key) => first.get(key)))).toEqual([undefined, undefined, undefined]);
      expect((await first.get('other'))?.data).toEqual(round % 2 === 0 ? undefined : { v: 7 });
      expect(await first.deleteByUser('u')).toBe(round % 2 === 0 ? 0 : 1);
    }
  });
});
