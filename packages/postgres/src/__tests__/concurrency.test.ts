import type { SessionRecord } from '@tupik/middleware';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PgRateLimitStore, PgSessionStore, PgTtlStore } from '../index.js';
import { freshTable, migrate, pgPool, SERVER_URL } from './backends.js';

/** What needs several connections: skipped without `TUPIK_POSTGRES_URL`. */
describe.skipIf(SERVER_URL === undefined)('with 20 connections to a server', { timeout: 60_000 }, () => {
  let backend: Awaited<ReturnType<typeof pgPool>>;
  beforeAll(async () => {
    backend = await pgPool();
  });
  afterAll(() => backend.close());

  const ttlStore = async (): Promise<{ store: PgTtlStore; table: string }> => {
    const table = freshTable();
    await migrate(backend.client, PgTtlStore.schema(table));
    return { table, store: new PgTtlStore({ client: backend.client, table }) };
  };
  const times = <T>(count: number, run: (index: number) => Promise<T>): Promise<T[]> => Promise.all(Array.from({ length: count }, (_, index) => run(index)));
  const winners = (answers: readonly boolean[]): number => answers.filter(Boolean).length;

  it('gives an absent, an expired and a compared key to one of 40 callers, 50 times over', async () => {
    const { store } = await ttlStore();
    for (let round = 0; round < 50; round += 1) {
      const key = `k${round}`;
      if (round % 2 === 0) await store.set(key, 'old', -1);
      const claims = await times(40, (index) => store.add(key, index, 60_000));
      expect(winners(claims)).toBe(1);
      const owner = claims.indexOf(true);
      expect(await store.get(key)).toBe(owner);
      expect(winners(await times(40, (index) => store.setIf(key, owner, { done: index }, 60_000)))).toBe(1);
    }
  });

  it('a claim waits for the transaction that holds the key and follows its outcome', async () => {
    const { store, table } = await ttlStore();
    for (const outcome of ['COMMIT', 'ROLLBACK'] as const) {
      const holder = await backend.pool.connect();
      try {
        await holder.query('BEGIN');
        expect(await new PgTtlStore({ client: holder, table }).add(outcome, 'holder', 60_000)).toBe(true);
        const waiting = store.add(outcome, 'waiter', 60_000);
        expect(await Promise.race([waiting, new Promise((resolve) => setTimeout(resolve, 100, 'waits'))])).toBe('waits');
        await holder.query(outcome);
        expect(await waiting).toBe(outcome === 'ROLLBACK');
        expect(await store.get(outcome)).toBe(outcome === 'ROLLBACK' ? 'waiter' : 'holder');
      } finally {
        holder.release();
      }
    }
  });

  it('counts 2000 concurrent hits of one key exactly', async () => {
    const table = freshTable();
    await migrate(backend.client, PgRateLimitStore.schema(table));
    const store = new PgRateLimitStore({ client: backend.client, table });
    const entries = await times(2000, () => store.increment('hot', 60_000));
    expect(new Set(entries.map((entry) => entry.count)).size).toBe(2000);
    expect(new Set(entries.map((entry) => entry.resetAt)).size).toBe(1);
    expect((await store.get('hot'))?.count).toBe(2000);
  });

  it('a renewal never undoes an update, and nothing brings a deleted session back', async () => {
    const table = freshTable();
    await migrate(backend.client, PgSessionStore.schema(table));
    const store = new PgSessionStore({ client: backend.client, table });
    const now = Date.now();
    const record = (v: number): SessionRecord => ({ data: { v }, userId: 'u', createdAt: now, expiresAt: now + 60_000, absoluteExpiresAt: now + 600_000 });
    for (let round = 1; round <= 50; round += 1) {
      await store.set('k', record(0));
      await Promise.all([...Array.from({ length: 10 }, () => store.extend('k', now + 90_000)), store.touch('k', record(round))]);
      expect((await store.get('k'))?.data).toEqual({ v: round });
      await Promise.all([
        ...Array.from({ length: 5 }, () => store.extend('k', now + 90_000)),
        store.deleteByUser('u'),
        ...Array.from({ length: 5 }, () => store.touch('k', record(-1))),
      ]);
      expect(await store.get('k')).toBeUndefined();
    }
  });

  it('a rotation keeps an update that was accepted, happens once and does not escape a revocation', async () => {
    const table = freshTable();
    await migrate(backend.client, PgSessionStore.schema(table));
    const store = new PgSessionStore({ client: backend.client, table });
    const now = Date.now();
    const record = (v: number): SessionRecord => ({ data: { v }, userId: 'u', createdAt: now, expiresAt: now + 60_000, absoluteExpiresAt: now + 600_000 });
    for (let round = 1; round <= 100; round += 1) {
      const names = Array.from({ length: 5 }, (_, index) => `n${round}-${index}`);
      await store.set('k', record(0));
      const [updated, ...moved] = await Promise.all([store.touch('k', record(round)), ...names.map((name) => store.rotate('k', name))]);
      const winner = names[moved.findIndex((each) => each !== undefined)] ?? '';
      expect(moved.filter((each) => each !== undefined)).toHaveLength(1);
      expect((await store.get(winner))?.data).toEqual({ v: updated ? round : 0 });
      expect(await store.get('k')).toBeUndefined();
      await Promise.all([store.rotate(winner, 'next'), store.deleteByUser('u')]);
      expect([await store.get(winner), await store.get('next')]).toEqual([undefined, undefined]);
    }
  });

  it('a logout that still has the old key ends the session, wherever a rotation is', async () => {
    const table = freshTable();
    await migrate(backend.client, PgSessionStore.schema(table));
    const store = new PgSessionStore({ client: backend.client, table });
    const now = Date.now();
    for (let round = 1; round <= 100; round += 1) {
      const record: SessionRecord = { data: { v: '\u0000' }, userId: 'u', lineage: `l${round}`, createdAt: now, expiresAt: now + 60_000, absoluteExpiresAt: now + 600_000 };
      await store.set('k', record);
      await store.set('other', { ...record, lineage: 'other' });
      if (round % 2 === 0) await store.rotate('k', 'n');
      await Promise.all([store.rotate(round % 2 === 0 ? 'n' : 'k', 'next'), store.destroy('k', record), store.rotate('next', 'last')]);
      expect(await Promise.all(['k', 'n', 'next', 'last'].map((key) => store.get(key)))).toEqual([undefined, undefined, undefined, undefined]);
      expect(await store.deleteByUser('u')).toBe(1);
    }
  });

  it('several purges at once share the rows and spare a key that is being taken over', async () => {
    const { store, table } = await ttlStore();
    await backend.client.query(`INSERT INTO "${table}" (key, expires_at, value) SELECT 'k' || g, now() - interval '1 second', '1' FROM generate_series(1, 5000) g`);
    const [claimed, ...purged] = await Promise.all([
      store.add('k1', 'mine', 60_000),
      ...Array.from({ length: 5 }, () => store.purgeExpired(undefined, { batch: 100 })),
    ]);
    expect(claimed).toBe(true);
    expect(await store.get('k1')).toBe('mine');
    const total = (purged as number[]).reduce((sum, count) => sum + count, 0) + (await store.purgeExpired());
    // k1 was either purged before the claim inserted it again, or taken over in place.
    expect([4999, 5000]).toContain(total);
    expect((await backend.client.query(`SELECT key FROM "${table}"`)).rows).toEqual([{ key: 'k1' }]);
  });
});
