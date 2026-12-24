import { createApp, createModule } from '@tupik/core';
import { idempotency, rateLimit, session } from '@tupik/middleware';
import type { SessionRecord } from '@tupik/middleware';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { fromPostgresJs, perRequest, PgRateLimitStore, PgSessionStore, PgTtlStore } from '../index.js';
import type { PgQueryable, PgSource } from '../index.js';
import { freshTable, migrate, pglite } from './backends.js';
import type { Backend } from './backends.js';

let backend: Backend;
beforeAll(async () => {
  backend = await pglite();
}, 60_000);
afterAll(() => backend.close());

const Stores = [PgTtlStore, PgSessionStore, PgRateLimitStore] as const;

/** A client that records what it is asked to run and answers from `rows`. */
function recorder(rows: unknown[] = []): PgQueryable & { readonly calls: { text: string; values: unknown[] | undefined }[] } {
  const calls: { text: string; values: unknown[] | undefined }[] = [];
  return { calls, query: async (text, values) => (calls.push({ text, values }), { rows }) };
}

const record = (now: number, data: unknown = { v: 1 }): SessionRecord => ({ data, userId: 'u', createdAt: now, expiresAt: now + 60_000, absoluteExpiresAt: now + 600_000 });

describe('schema()', () => {
  it('creates the default tables, and running it twice changes nothing', async () => {
    for (const Store of Stores) {
      await migrate(backend.client, Store.schema());
      await migrate(backend.client, Store.schema());
    }
    const { rows } = await backend.client.query("SELECT relname, relpersistence FROM pg_class WHERE relname LIKE 'tupik%' AND relkind = 'r' ORDER BY relname");
    // Only the counters may vanish after a crash of the server.
    expect(rows).toEqual([
      { relname: 'tupik_kv', relpersistence: 'p' },
      { relname: 'tupik_rate_limits', relpersistence: 'u' },
      { relname: 'tupik_sessions', relpersistence: 'p' },
    ]);
  });

  it('accepts a schema name and a reserved word, and the store uses the same table', async () => {
    await backend.client.query('CREATE SCHEMA IF NOT EXISTS app');
    for (const table of ['app.user', 'order']) {
      await migrate(backend.client, PgSessionStore.schema(table));
      const store = new PgSessionStore({ client: backend.client, table });
      await store.set('k', record(Date.now()));
      expect((await store.get('k'))?.userId).toBe('u');
      expect(await store.deleteByUser('u')).toBe(1);
    }
  });

  it.each(['', 'a b', 'a;DROP TABLE x', 'a"b', "a'b", 'A', '1a', 'a.b.c', '.a', 'a.', 'a--', 'é', 'a'.repeat(55)])('refuses the table name %j', (table) => {
    for (const Store of Stores) {
      expect(() => Store.schema(table)).toThrow(TypeError);
      expect(() => new Store({ client: backend.client, table })).toThrow(TypeError);
    }
  });
});

describe('statements', () => {
  it('pass every value as a parameter and never touch the schema of the database', async () => {
    const client = recorder([{ count: 1, reset_ms: 1 }]);
    const marker = 'MARKER';
    const ttl = new PgTtlStore({ client });
    await ttl.get(marker);
    await ttl.add(marker, marker, 1);
    await ttl.set(marker, marker, 1);
    await ttl.setIf(marker, marker, marker, 1);
    await ttl.deleteIf(marker, marker);
    await ttl.delete(marker);
    const sessions = new PgSessionStore({ client });
    await sessions.get(marker);
    await sessions.set(marker, record(0, marker));
    await sessions.touch(marker, record(0, marker));
    await sessions.extend(marker, 1);
    await sessions.rotate(marker, marker);
    await sessions.deleteByUser(marker);
    await sessions.delete(marker);
    const limits = new PgRateLimitStore({ client });
    await limits.get(marker);
    await limits.increment(marker, 1);
    expect(client.calls).toHaveLength(15);
    for (const { text, values } of client.calls) {
      expect(text).not.toContain(marker);
      expect(JSON.stringify(values)).toContain(marker);
      expect(text).not.toMatch(/\b(CREATE|ALTER|DROP|SET LOCAL|SET SESSION|LOCK)\b/);
    }
  });

  it('reads name now(), so a query cache in front of the database does not keep them', async () => {
    for (const now of [undefined, () => 5]) {
      const client = recorder();
      const options = { client, ...(now === undefined ? {} : { now }) };
      await new PgTtlStore(options).get('k');
      await new PgSessionStore(options).get('k');
      await new PgRateLimitStore(options).get('k');
      expect(client.calls.map(({ text }) => text.includes('now()'))).toEqual([true, true, true]);
    }
  });

  it('errors of the driver go up as they are', async () => {
    const error = new Error('connection terminated');
    const client: PgQueryable = { query: async () => Promise.reject(error) };
    await expect(new PgTtlStore({ client }).add('k', 1, 1)).rejects.toBe(error);
  });

  it('an unreadable row counts as absent', async () => {
    const client = recorder([{ value: 'not json', record: 'not json', expires_ms: 1 }]);
    expect(await new PgTtlStore({ client }).get('k')).toBeUndefined();
    expect(await new PgSessionStore({ client }).get('k')).toBeUndefined();
    for (const text of ['null', '1', '{}', '{"createdAt":1,"absoluteExpiresAt":2}']) {
      expect(await new PgSessionStore({ client: recorder([{ record: text, expires_ms: 1 }]) }).get('k')).toBeUndefined();
    }
  });

  it('numbers a driver returns as text are read as numbers', async () => {
    const client = recorder([{ count: '3', reset_ms: '1700000000123.0002' }]);
    expect(await new PgRateLimitStore({ client }).increment('k', 1)).toEqual({ count: 3, resetAt: 1_700_000_000_123 });
    await expect(new PgRateLimitStore({ client: recorder() }).increment('k', 1)).rejects.toThrow(/no counter/);
  });
});

describe('purgeExpired', () => {
  it.each(Stores.map((Store) => [Store.name, Store] as const))('%s deletes expired rows in batches and keeps the live ones', async (_name, Store) => {
    const table = freshTable();
    await migrate(backend.client, Store.schema(table));
    const column = Store === PgTtlStore ? 'value' : Store === PgSessionStore ? 'record' : 'count';
    const content = Store === PgRateLimitStore ? '1' : `'1'`;
    await backend.client.query(
      `INSERT INTO "${table}" (key, expires_at, ${column}) SELECT 'old' || g, now() - interval '1 second', ${content} FROM generate_series(1, 25) g ` +
        `UNION ALL SELECT 'live' || g, now() + interval '1 hour', ${content} FROM generate_series(1, 3) g`,
    );
    let statements = 0;
    const client: PgQueryable = { query: (text, values) => ((statements += 1), backend.client.query(text, values)) };
    const store = new Store({ client, table });
    expect(await store.purgeExpired(undefined, { batch: 10 })).toBe(25);
    expect(statements).toBe(3);
    expect(await store.purgeExpired()).toBe(0);
    expect((await backend.client.query(`SELECT count(*)::int AS live FROM "${table}"`)).rows).toEqual([{ live: 3 }]);
    for (const batch of [0, -1, 1.5, Number.NaN]) await expect(store.purgeExpired(undefined, { batch })).rejects.toThrow(RangeError);
  });
});

describe('client', () => {
  it('is required, and a source without a client for the request says so', async () => {
    for (const Store of Stores) expect(() => new Store({} as never)).toThrow(/client is required/);
    await expect(new PgTtlStore({ client: () => undefined }).get('k', { env: {} })).rejects.toThrow(/PgTtlStore: no PostgreSQL client/);
  });

  it('a postgres.js client passed as it is gets an error that names fromPostgresJs', async () => {
    const sql = Object.assign(() => ({}), { unsafe: async () => [] });
    await expect(new PgTtlStore({ client: sql as unknown as PgSource }).get('k')).rejects.toThrow(/fromPostgresJs/);
  });

  it('comes from the env of the request', async () => {
    const [first, second] = [recorder(), recorder()];
    const store = new PgTtlStore({ client: (env) => (env as { DB: PgQueryable }).DB });
    await store.get('k', { env: { DB: first } });
    await store.get('k', { env: { DB: second } });
    await store.purgeExpired({ env: { DB: second } });
    expect([first.calls.length, second.calls.length]).toEqual([1, 2]);
  });

  it('perRequest creates one client per request and shares it between stores', async () => {
    const created: PgQueryable[] = [];
    const client = perRequest(() => {
      const each = recorder([{ count: 1, reset_ms: 1 }]);
      created.push(each);
      return each;
    });
    const [ttl, limits] = [new PgTtlStore({ client }), new PgRateLimitStore({ client })];
    const env = {};
    const [one, two] = [{ env }, { env }];
    await Promise.all([ttl.get('k', one), limits.increment('k', 1, one), ttl.get('k', one)]);
    expect(created).toHaveLength(1);
    await ttl.get('k', two);
    expect(created).toHaveLength(2);
    // Outside a request there is nothing to share it with.
    await ttl.get('k');
    await ttl.get('k');
    expect(created).toHaveLength(4);
    await expect(new PgTtlStore({ client: perRequest(() => undefined) }).get('k', one)).rejects.toThrow(/no PostgreSQL client/);
  });

  it('fromPostgresJs passes text and values to unsafe() and answers the rows', async () => {
    const calls: unknown[][] = [];
    const client = fromPostgresJs({ unsafe: async (...args) => (calls.push(args), Object.assign([{ ok: 1 }], { count: 1 })) });
    expect(await client.query('SELECT $1', ['a'])).toEqual({ rows: [{ ok: 1 }] });
    await client.query('SELECT 1');
    expect(calls).toEqual([['SELECT $1', ['a'], { prepare: true }], ['SELECT 1', [], { prepare: true }]]);
  });
});

describe('two instances of an app on one database', () => {
  const MINUTE = 60_000;

  /** An instance with its own stores, over the shared tables; `env` carries the client, as on Workers. */
  function instance(now: () => number, runs: { count: number }) {
    const client = perRequest((env) => (env as { DB: PgQueryable }).DB);
    const sessions = session<{ v: number }>({ store: new PgSessionStore({ client, now }), now });
    const app = createApp().register(
      createModule('', { access: 'public' })
        .use(rateLimit({ windowMs: MINUTE, limit: 3, keyGenerator: (ctx) => ctx.req.headers.get('x-client') ?? undefined, store: new PgRateLimitStore({ client, now }) }))
        .use(sessions)
        .use(idempotency({ store: new PgTtlStore({ client, now }), principal: false }))
        .post('/pay', { handler: () => ({ run: (runs.count += 1) }) })
        .post('/login', { handler: async (ctx) => (await sessions.get(ctx).create({ v: 1 }, { userId: 'u' }), { ok: true }) })
        .post('/set', { handler: async (ctx) => (await sessions.get(ctx).update({ v: 2 }), { ok: true }) })
        .post('/logout-all', { handler: async (ctx) => ({ count: await sessions.get(ctx).revokeAll() }) })
        .get('/slow', { handler: async () => (await gate.promise, { ok: true }) })
        .get('/me', { handler: (ctx) => ({ data: sessions.get(ctx).data ?? null }) }),
    );
    return (path: string, init: RequestInit = {}) => app.fetch(new Request('https://t.example' + path, init), { DB: backend.client });
  }

  let gate: { promise: Promise<void>; open: () => void };

  it('share idempotency keys, sessions and rate limits', async () => {
    for (const Store of Stores) await migrate(backend.client, Store.schema());
    let time = 1_800_000_000_000;
    const runs = { count: 0 };
    const [a, b] = [instance(() => time, runs), instance(() => time, runs)];
    let open: () => void = () => undefined;
    gate = { promise: new Promise((resolve) => (open = resolve)), open: () => open() };

    const pay = { method: 'POST', body: '{}', headers: { 'idempotency-key': 'k' } };
    expect(await (await a('/pay', pay)).json()).toEqual({ run: 1 });
    const replay = await b('/pay', pay);
    expect(replay.headers.get('idempotent-replayed')).toBe('true');
    expect(await replay.json()).toEqual({ run: 1 });

    const cookie = (await a('/login', { method: 'POST' })).headers.getSetCookie()[0]?.split(';')[0] ?? '';
    const headers = { cookie };
    time += 5 * MINUTE;
    // A renewal on one instance keeps the update another one made meanwhile.
    const slow = a('/slow', { headers });
    await new Promise((resolve) => setTimeout(resolve, 50));
    await b('/set', { method: 'POST', headers });
    gate.open();
    await slow;
    expect(await (await b('/me', { headers })).json()).toEqual({ data: { v: 2 } });
    expect(await (await b('/logout-all', { method: 'POST', headers })).json()).toEqual({ count: 1 });
    expect(await (await a('/me', { headers })).json()).toEqual({ data: null });

    const hit = { headers: { 'x-client': 'c' } };
    const statuses: number[] = [];
    for (const each of [a, b, a, b]) statuses.push((await each('/me', hit)).status);
    expect(statuses).toEqual([200, 200, 200, 429]);
    time += MINUTE;
    expect((await a('/me', hit)).status).toBe(200);
  });
});
