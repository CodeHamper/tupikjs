import type { PGlite } from '@electric-sql/pglite';
import type pg from 'pg';
import postgres from 'postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fromPostgresJs, IdempotencyKeyReusedError, onceInTransaction, PgTtlStore } from '../index.js';
import type { PgOnceResult, PgQueryable } from '../index.js';
import { freshTable, migrate, pglite, pgPool, SERVER_URL } from './backends.js';

type Transaction = <T>(run: (tx: PgQueryable) => Promise<T>) => Promise<T>;
interface Database {
  readonly client: PgQueryable;
  readonly transaction: Transaction;
  close(): Promise<void>;
}

/** BEGIN, then COMMIT or ROLLBACK: what the README tells an app to do. */
async function inTransaction<T>(pool: pg.Pool, run: (tx: pg.PoolClient) => Promise<T>, begin = 'BEGIN'): Promise<T> {
  const connection = await pool.connect();
  try {
    await connection.query(begin);
    const value = await run(connection);
    await connection.query('COMMIT');
    return value;
  } catch (error) {
    await connection.query('ROLLBACK');
    throw error;
  } finally {
    connection.release();
  }
}

const databases: readonly (readonly [string, () => Promise<Database>])[] = [
  ['PGlite', async () => {
    const backend = await pglite();
    return { ...backend, transaction: (run) => (backend.client as PGlite).transaction((tx) => run(tx)) as ReturnType<typeof run> };
  }],
  ...(SERVER_URL === undefined ? [] : [
    ['pg', async () => {
      const backend = await pgPool();
      return { ...backend, transaction: (run) => inTransaction(backend.pool, run) };
    }],
    ['postgres.js', async () => {
      const sql = postgres(SERVER_URL ?? '', { max: 20, onnotice: () => undefined });
      return { client: fromPostgresJs(sql), close: () => sql.end(), transaction: (run) => sql.begin((tx) => run(fromPostgresJs(tx))) as ReturnType<typeof run> };
    }],
  ] as const satisfies readonly (readonly [string, () => Promise<Database>])[]),
];

/** A table for the keys and one for the effects of the work. */
async function tables(client: PgQueryable): Promise<{ table: string; charges: string; count: () => Promise<number>; charge: (tx: PgQueryable, op: string) => Promise<{ id: number }> }> {
  const [table, charges] = [freshTable(), freshTable()];
  await migrate(client, PgTtlStore.schema(table));
  await migrate(client, `CREATE TABLE ${charges} (id serial PRIMARY KEY, op text NOT NULL)`);
  return {
    table,
    charges,
    count: async () => ((await client.query(`SELECT count(*)::int AS n FROM ${charges}`)).rows[0] as { n: number }).n,
    charge: async (tx, op) => ({ id: ((await tx.query(`INSERT INTO ${charges} (op) VALUES ($1) RETURNING id`, [op])).rows[0] as { id: number }).id }),
  };
}

describe.each(databases)('onceInTransaction on %s', (_name, open) => {
  let db: Database;
  beforeAll(async () => {
    db = await open();
  }, 60_000);
  afterAll(() => db.close());

  const setup = async () => {
    const { table, charge, count } = await tables(db.client);
    const options = { key: 'k', fingerprint: 'f', ttlMs: 60_000, table };
    const pay = (over: Partial<typeof options> = {}) => db.transaction((tx) => onceInTransaction(tx, { ...options, ...over }, () => charge(tx, 'k')));
    return { table, charge, count, options, pay };
  };

  it('runs the work once and replays its result', async () => {
    const { pay, count } = await setup();
    const first = await pay();
    expect(first.replayed).toBe(false);
    expect(await pay()).toEqual({ replayed: true, result: first.result });
    expect((await pay({ key: 'other' })).replayed).toBe(false);
    expect(await count()).toBe(2);
  });

  it('refuses the key with another fingerprint, and the stored result stays', async () => {
    const { pay, count } = await setup();
    const first = await pay();
    const error = await pay({ fingerprint: 'g' }).catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(IdempotencyKeyReusedError);
    expect(error).toMatchObject({ code: 'IDEMPOTENCY_KEY_REUSED', name: 'IdempotencyKeyReusedError' });
    expect(await pay()).toEqual({ replayed: true, result: first.result });
    expect(await count()).toBe(1);
  });

  it('a throw rolls back the work and frees the key', async () => {
    const { pay, count, options, charge } = await setup();
    const failing = db.transaction((tx) => onceInTransaction(tx, options, async () => {
      await charge(tx, 'k');
      throw new Error('boom');
    }));
    await expect(failing).rejects.toThrow('boom');
    expect(await count()).toBe(0);
    expect((await pay()).replayed).toBe(false);
    expect(await count()).toBe(1);
  });

  it('a throw after the function returned takes the key back too', async () => {
    const { pay, count, options, charge } = await setup();
    const failing = db.transaction(async (tx) => {
      await onceInTransaction(tx, options, () => charge(tx, 'k'));
      throw new Error('late');
    });
    await expect(failing).rejects.toThrow('late');
    expect((await pay()).replayed).toBe(false);
    expect(await count()).toBe(1);
  });

  it('leaves the key free when the caller commits although the work threw', async () => {
    const { pay, options } = await setup();
    await db.transaction((tx) => onceInTransaction(tx, options, () => Promise.reject(new Error('boom'))).catch(() => undefined));
    expect((await pay()).replayed).toBe(false);
  });

  it('runs again once the entry expired, and purgeExpired removes it', async () => {
    const { pay, count, table } = await setup();
    await pay();
    const store = new PgTtlStore({ client: db.client, table });
    expect(await store.purgeExpired()).toBe(0);
    const expire = () => db.client.query(`UPDATE ${table} SET expires_at = now() - interval '1 second'`);
    await expire();
    expect((await pay({ fingerprint: 'g' })).replayed).toBe(false);
    expect((await pay({ fingerprint: 'g' })).replayed).toBe(true);
    expect(await count()).toBe(2);
    await expire();
    expect(await store.purgeExpired()).toBe(1);
  });

  it('counts the TTL from the end of the work', async () => {
    const { options, table } = await setup();
    const clock = async (tx: PgQueryable): Promise<string> => ((await tx.query('SELECT clock_timestamp()::text AS at')).rows[0] as { at: string }).at;
    // Compared on the clock of the database, in the database: how long the test itself takes does not matter.
    const { result: ended } = await db.transaction((tx) => onceInTransaction(tx, options, async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
      return clock(tx);
    }));
    const { rows } = await db.client.query(
      `SELECT expires_at >= $1::timestamptz + interval '60 seconds' AS from_the_end, expires_at <= clock_timestamp() + interval '60 seconds' AS not_later FROM ${table}`,
      [ended],
    );
    expect(rows).toEqual([{ from_the_end: true, not_later: true }]);
  });

  it('shares the table with PgTtlStore without sharing its keys', async () => {
    const { pay, table } = await setup();
    const store = new PgTtlStore({ client: db.client, table });
    await store.set('k', 'mine', 60_000);
    expect((await pay()).replayed).toBe(false);
    expect(await store.get('k')).toBe('mine');
  });

  it.each([[undefined], [null], ['a\u0000b \'q\' é'], [{ list: [1, { a: null }] }]])('replays the result %j', async (value) => {
    const { options } = await setup();
    const run = () => db.transaction((tx) => onceInTransaction(tx, options, async () => value));
    expect(await run()).toEqual({ replayed: false, result: value });
    expect(await run()).toEqual({ replayed: true, result: value });
  });

  it('refuses to run outside a transaction, before anything is written', async () => {
    const { options, table } = await setup();
    let runs = 0;
    await expect(onceInTransaction(db.client, options, async () => (runs += 1))).rejects.toThrow(/inside a transaction/);
    expect(runs).toBe(0);
    expect((await db.client.query(`SELECT key FROM ${table}`)).rows).toEqual([]);
  });

  it('fails, so that the caller rolls back, when the work deleted the entry or broke the transaction', async () => {
    const { options, table, count, charge } = await setup();
    const withWork = (statement: string) => db.transaction((tx) => onceInTransaction(tx, options, async () => {
      await charge(tx, 'k');
      await tx.query(statement).catch(() => undefined);
    }));
    await expect(withWork(`DELETE FROM ${table}`)).rejects.toThrow(/disappeared/);
    await expect(withWork('SELECT 1/0')).rejects.toThrow();
    expect(await count()).toBe(0);
  });
});

describe('arguments and stored entries', () => {
  const answers = (...rows: unknown[][]): PgQueryable => ({ query: async () => ({ rows: rows.shift() ?? [] }) });
  const options = { key: 'k', fingerprint: 'f', ttlMs: 1 };
  const work = async (): Promise<void> => undefined;

  it('are checked before the first statement', async () => {
    const client: PgQueryable = { query: () => Promise.reject(new Error('not reached')) };
    for (const wrong of [{ key: '' }, { key: 1 }, { fingerprint: undefined }, { table: 'a b' }]) {
      await expect(onceInTransaction(client, { ...options, ...wrong } as never, work)).rejects.toThrow(TypeError);
    }
    for (const ttlMs of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) await expect(onceInTransaction(client, { ...options, ttlMs }, work)).rejects.toThrow(RangeError);
  });

  it('an entry that is not readable is an error, not a replay', async () => {
    for (const row of [{ value: 'not json' }, { value: 'null' }, { value: '{}' }]) {
      await expect(onceInTransaction(answers([], [], [row]), options, work)).rejects.toThrow(/not readable/);
    }
    await expect(onceInTransaction(answers(), options, work)).rejects.toThrow(/not readable/);
  });

  it('errors of the driver go up as they are; the missing transaction of Bun is recognized', async () => {
    const failing = (error: unknown): PgQueryable => ({ query: () => Promise.reject(error) });
    const error = new Error('connection terminated');
    await expect(onceInTransaction(failing(error), options, work)).rejects.toBe(error);
    await expect(onceInTransaction(failing(null), options, work)).rejects.toBeNull();
    await expect(onceInTransaction(failing({ errno: '25P01' }), options, work)).rejects.toThrow(/inside a transaction/);
  });
});

/** What needs several connections: skipped without `TUPIK_POSTGRES_URL`. */
describe.skipIf(SERVER_URL === undefined)('onceInTransaction with 20 connections', { timeout: 60_000 }, () => {
  let backend: Awaited<ReturnType<typeof pgPool>>;
  beforeAll(async () => {
    backend = await pgPool();
  });
  afterAll(() => backend.close());
  const LIMITED = "BEGIN; SET LOCAL lock_timeout = '10s'";

  it('40 concurrent calls with one key run the work once', async () => {
    const { table, charge, count } = await tables(backend.client);
    for (let round = 1; round <= 10; round += 1) {
      const options = { key: `k${round}`, fingerprint: 'f', ttlMs: 60_000, table };
      const answers = await Promise.all(
        Array.from({ length: 40 }, () => inTransaction(backend.pool, (tx) => onceInTransaction(tx, options, () => charge(tx, options.key)), LIMITED)),
      );
      expect(answers.filter((answer) => !answer.replayed)).toHaveLength(1);
      expect(new Set(answers.map((answer) => answer.result.id)).size).toBe(1);
      expect(await count()).toBe(round);
    }
  });

  it('40 concurrent calls share one expired key', async () => {
    const { table, charge, count } = await tables(backend.client);
    const options = { key: 'k', fingerprint: 'f', ttlMs: 60_000, table };
    const pay = () => inTransaction(backend.pool, (tx) => onceInTransaction(tx, options, () => charge(tx, 'k')), LIMITED);
    await pay();
    await backend.client.query(`UPDATE ${table} SET expires_at = now() - interval '1 second'`);
    const answers = await Promise.all(Array.from({ length: 40 }, pay));
    expect(answers.filter((answer) => !answer.replayed)).toHaveLength(1);
    expect(await count()).toBe(2);
  });

  it('100 operations with 5 clients each and injected failures have exactly 100 effects', async () => {
    const { table, charge, charges } = await tables(backend.client);
    let failures = 0;
    const client = async (operation: number, who: number): Promise<PgOnceResult<{ id: number }>> => {
      for (let attempt = 0; ; attempt += 1) {
        // Before the effect, after it, after the result was stored; the connection dies before COMMIT; the answer of COMMIT is lost.
        const fault = attempt < 3 ? (operation * 7 + who * 3 + attempt) % 6 : -1;
        const connection = await backend.pool.connect();
        let broken = false;
        const onError = (): void => undefined;
        connection.on('error', onError);
        try {
          await connection.query(LIMITED);
          const answer = await onceInTransaction(connection, { key: `op-${operation}`, fingerprint: 'f', ttlMs: 60_000, table }, async () => {
            if (fault === 0) throw new Error('before');
            const result = await charge(connection, `op-${operation}`);
            if (fault === 1) throw new Error('after');
            return result;
          });
          if (fault === 2) throw new Error('late');
          if (fault === 3) await connection.query('SELECT pg_terminate_backend(pg_backend_pid())');
          await connection.query('COMMIT');
          if (fault === 4) throw new Error('the answer was lost');
          return answer;
        } catch {
          failures += 1;
          broken = await connection.query('ROLLBACK').then(() => false, () => true);
        } finally {
          connection.off('error', onError);
          connection.release(broken);
        }
      }
    };
    const answers = await Promise.all(Array.from({ length: 500 }, (_, index) => client(Math.floor(index / 5), index % 5)));
    const { rows } = await backend.client.query(`SELECT count(*)::int AS effects, count(DISTINCT op)::int AS operations FROM ${charges}`);
    expect(rows).toEqual([{ effects: 100, operations: 100 }]);
    // The five clients of an operation, whatever they went through, got the one result.
    expect(new Set(answers.map((answer) => answer.result.id)).size).toBe(100);
    for (let operation = 0; operation < 100; operation += 1) {
      expect(new Set(answers.slice(operation * 5, operation * 5 + 5).map((answer) => answer.result.id)).size).toBe(1);
    }
    expect(failures).toBeGreaterThan(100);
  });

  it('a waiter follows the outcome of the first transaction, and lock_timeout ends the wait', async () => {
    const { table, charge } = await tables(backend.client);
    for (const outcome of ['COMMIT', 'ROLLBACK'] as const) {
      const options = { key: outcome, fingerprint: 'f', ttlMs: 60_000, table };
      const holder = await backend.pool.connect();
      try {
        await holder.query('BEGIN');
        await onceInTransaction(holder, options, () => charge(holder, outcome));
        const run = (begin: string) => inTransaction(backend.pool, (tx) => onceInTransaction(tx, options, () => charge(tx, outcome)), begin);
        await expect(run("BEGIN; SET LOCAL lock_timeout = '50ms'")).rejects.toMatchObject({ code: '55P03' });
        const waiting = run(LIMITED);
        await new Promise((resolve) => setTimeout(resolve, 50));
        await holder.query(outcome);
        expect((await waiting).replayed).toBe(outcome === 'COMMIT');
      } finally {
        holder.release();
      }
    }
  });

  it('under REPEATABLE READ a race is a serialization error, never a second effect', async () => {
    const { table, charge, count } = await tables(backend.client);
    const options = { key: 'k', fingerprint: 'f', ttlMs: 60_000, table };
    const outcomes = await Promise.allSettled(
      Array.from({ length: 10 }, () => inTransaction(backend.pool, (tx) => onceInTransaction(tx, options, () => charge(tx, 'k')), 'BEGIN ISOLATION LEVEL REPEATABLE READ')),
    );
    for (const outcome of outcomes) if (outcome.status === 'rejected') expect(outcome.reason).toMatchObject({ code: '40001' });
    expect(await count()).toBe(1);
  });
});
