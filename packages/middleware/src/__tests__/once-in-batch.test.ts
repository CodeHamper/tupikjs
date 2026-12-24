import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { D1TtlStore, IdempotencyKeyReusedError, onceInBatch } from '../index.js';
import type { D1BatchDatabaseLike } from '../index.js';
import { SqliteD1 } from './fakes.js';

const SCHEMA = [
  D1TtlStore.schema(),
  D1TtlStore.schema('compact', { compact: true }),
  'CREATE TABLE charges (id TEXT PRIMARY KEY, amount INTEGER NOT NULL)',
  'CREATE TABLE accounts (id TEXT PRIMARY KEY, balance INTEGER NOT NULL CHECK (balance >= 0))',
].join(';\n');

let runtime: Miniflare | undefined;
let workerd: Awaited<ReturnType<Miniflare['getD1Database']>>;
beforeAll(async () => {
  runtime = new Miniflare(convertV4MiniflareOptions({ modules: true, script: 'export default { fetch: () => new Response(null) }', d1Databases: ['DB'] }));
  workerd = await runtime.getD1Database('DB');
  await workerd.batch(SCHEMA.split(';').filter((each) => each.trim() !== '').map((each) => workerd.prepare(each)));
}, 60_000);
afterAll(() => runtime?.dispose());

const databases: [string, string, () => D1BatchDatabaseLike][] = [
  ['SQLite', 'tupik_kv', () => new SqliteD1(SCHEMA)],
  ['workerd', 'tupik_kv', () => workerd],
  ['workerd', 'compact', () => workerd],
];

// The timeout is a guard for a stuck test: every statement of workerd is a round trip to another process.
describe.each(databases)('onceInBatch on %s, table %s', { timeout: 30_000 }, (_name, table, open) => {
  let clock = 1_000_000;
  const now = (): number => clock;
  const setup = async () => {
    const db = open();
    // workerd keeps one database for the file: each test starts from empty tables.
    await db.batch(['DELETE FROM tupik_kv', 'DELETE FROM compact', 'DELETE FROM charges', 'DELETE FROM accounts', "INSERT INTO accounts VALUES ('a', 100)"].map((each) => db.prepare(each)));
    const options = { key: 'k', fingerprint: 'f', ttlMs: 60_000, table, now };
    /** One payment: a charge and a debit. The id of the charge is made by the app, so it is known before the batch. */
    const pay = (id: string, over: Partial<typeof options> & { amount?: number } = {}, target = db) => {
      const { amount = 10, ...rest } = over;
      return onceInBatch(target, { ...options, ...rest, result: { id } }, [
        target.prepare('INSERT INTO charges (id, amount) VALUES (?1, ?2)').bind(id, amount),
        target.prepare("UPDATE accounts SET balance = balance - ?1 WHERE id = 'a'").bind(amount),
      ]);
    };
    const count = async () => (await db.prepare('SELECT count(*) AS n FROM charges').first<{ n: number }>())?.n;
    const balance = async () => (await db.prepare('SELECT balance FROM accounts').first<{ balance: number }>())?.balance;
    return { db, pay, count, balance, options };
  };

  it('commits the statements once and replays the result', async () => {
    const { pay, count, balance } = await setup();
    expect(await pay('one')).toEqual({ replayed: false, result: { id: 'one' } });
    expect(await pay('two')).toEqual({ replayed: true, result: { id: 'one' } });
    expect(await pay('three', { key: 'other' })).toEqual({ replayed: false, result: { id: 'three' } });
    expect([await count(), await balance()]).toEqual([2, 80]);
  });

  it('20 concurrent calls with one key have one effect and one result', async () => {
    const { pay, count, balance } = await setup();
    const answers = await Promise.all(Array.from({ length: 20 }, (_, index) => pay(`c${index}`)));
    expect(answers.filter((answer) => !answer.replayed)).toHaveLength(1);
    expect(new Set(answers.map((answer) => answer.result.id)).size).toBe(1);
    expect([await count(), await balance()]).toEqual([1, 90]);
  });

  it('refuses the key with another fingerprint', async () => {
    const { pay, count } = await setup();
    await pay('one');
    const error = await pay('two', { fingerprint: 'g' }).catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(IdempotencyKeyReusedError);
    expect(error).toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED' });
    expect(await count()).toBe(1);
  });

  it('a statement that fails undoes everything and leaves the key free', async () => {
    const { pay, count, balance } = await setup();
    await expect(pay('one', { amount: 101 })).rejects.toThrow(/CHECK/);
    expect([await count(), await balance()]).toEqual([0, 100]);
    expect((await pay('one')).replayed).toBe(false);
  });

  it('runs again once the entry expired', async () => {
    const { pay, count } = await setup();
    await pay('one');
    clock += 60_000;
    expect(await pay('two', { fingerprint: 'g' })).toEqual({ replayed: false, result: { id: 'two' } });
    expect(await count()).toBe(2);
  });

  it('a batch that was committed without an answer is a replay for the retry', async () => {
    const { db, pay, count } = await setup();
    const lossy: D1BatchDatabaseLike = {
      prepare: (query) => db.prepare(query),
      batch: async (statements) => {
        await db.batch(statements);
        throw new Error('Network connection lost');
      },
    };
    expect(await pay('one', {}, lossy)).toEqual({ replayed: true, result: { id: 'one' } });
    expect(await pay('two')).toEqual({ replayed: true, result: { id: 'one' } });
    expect(await count()).toBe(1);
  });

  it('shares the table with D1TtlStore without sharing its keys', async () => {
    const { db, pay } = await setup();
    const store = new D1TtlStore({ database: db, table, now });
    await store.set('k', 'mine', 1_000);
    expect((await pay('one')).replayed).toBe(false);
    expect(await store.get('k')).toBe('mine');
    clock += 60_000;
    expect(await store.purgeExpired()).toBe(2);
  });
});

describe('onceInBatch', () => {
  it('checks its options before the first statement', async () => {
    const db = new SqliteD1(SCHEMA);
    const options = { key: 'k', fingerprint: 'f', ttlMs: 1, result: null };
    for (const wrong of [{ key: '' }, { key: 1 }, { fingerprint: undefined }, { table: 'a b' }]) {
      await expect(onceInBatch(db, { ...options, ...wrong } as never, [])).rejects.toThrow(TypeError);
    }
    for (const ttlMs of [0, -1, Number.NaN]) await expect(onceInBatch(db, { ...options, ttlMs }, [])).rejects.toThrow(RangeError);
    expect(db.rows('tupik_kv')).toEqual([]);
  });

  it('answers the error of the batch when the stored entry is not readable', async () => {
    const db = new SqliteD1(SCHEMA);
    for (const value of ['not json', 'null', '{}']) {
      db.sqlite.prepare("INSERT OR REPLACE INTO tupik_kv (key, value, expires_at) VALUES ('once:k', ?, 9e15)").run(value);
      await expect(onceInBatch(db, { key: 'k', fingerprint: 'f', ttlMs: 1, result: null }, [])).rejects.toThrow(/UNIQUE/);
    }
  });
});
