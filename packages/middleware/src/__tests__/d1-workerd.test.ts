import { createApp, createModule } from '@tupik/core';
import { convertV4MiniflareOptions, Miniflare } from 'miniflare';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { D1SessionStore, D1TtlStore, idempotency } from '../index.js';
import type { D1DatabaseLike, D1PreparedStatementLike, SessionRecord } from '../index.js';

/** The D1 stores on the D1 of workerd, which also says how many rows a statement wrote (what D1 bills). */
let runtime: Miniflare | undefined;
let database: Awaited<ReturnType<Miniflare['getD1Database']>>;
let written = 0;

/** The binding, counting `rows_written`. */
const counted: D1DatabaseLike = {
  prepare(query) {
    const wrap = (statement: ReturnType<typeof database.prepare>): D1PreparedStatementLike => ({
      bind: (...values) => wrap(statement.bind(...values)),
      first: <T,>() => statement.first<T>(),
      run: async () => {
        const result = await statement.run();
        written += result.meta.rows_written;
        return result;
      },
    });
    return wrap(database.prepare(query));
  },
};

async function migrate(sql: string): Promise<void> {
  await database.batch(sql.split(';').filter((each) => each.trim() !== '').map((each) => database.prepare(each)));
}

function takeWritten(): number {
  const count = written;
  written = 0;
  return count;
}

beforeAll(async () => {
  const worker = { modules: true, script: 'export default { fetch: () => new Response(null) }', d1Databases: ['DB'] };
  runtime = new Miniflare(convertV4MiniflareOptions(worker));
  database = await runtime.getD1Database('DB');
  await migrate([D1TtlStore.schema('full'), D1TtlStore.schema('compact', { compact: true }), D1SessionStore.schema()].join('\n'));
}, 60_000);

beforeEach(async () => {
  await migrate('DELETE FROM full; DELETE FROM compact; DELETE FROM tupik_sessions');
  written = 0;
});

afterAll(() => runtime?.dispose());

describe.each([
  { table: 'full', claim: 3, response: 2, purge: 1 },
  { table: 'compact', claim: 1, response: 1, purge: 1 },
])('D1TtlStore on workerd, $table table', ({ table, claim, response, purge }) => {
  it(`writes ${claim + response + purge} rows per idempotent request, purge included`, async () => {
    let now = 1_000_000;
    const store = new D1TtlStore({ database: counted, table, now: () => now });
    const own = { state: 'pending', attempt: 'a' };
    expect(await store.add('k', own, 60_000)).toBe(true);
    expect(takeWritten()).toBe(claim);
    expect(await store.add('k', { ...own, attempt: 'b' }, 60_000)).toBe(false);
    expect(takeWritten()).toBe(0);
    expect(await store.setIf('k', own, { state: 'done' }, 60_000)).toBe(true);
    expect(takeWritten()).toBe(response);
    now += 60_000;
    expect(await store.purgeExpired()).toBe(1);
    expect(takeWritten()).toBe(purge);
  });

  it('gives an expired key to one of many concurrent claims', async () => {
    let now = 1_000_000;
    const store = new D1TtlStore({ database: counted, table, now: () => now });
    await store.add('k', 'old', 1_000);
    now += 1_000;
    const won = await Promise.all(Array.from({ length: 20 }, (_, index) => store.add('k', index, 60_000)));
    expect(won.filter(Boolean)).toHaveLength(1);
    expect(await store.get('k')).toBe(won.indexOf(true));
  });

  it('purges in batches', async () => {
    let now = 1_000_000;
    const store = new D1TtlStore({ database: counted, table, now: () => now });
    for (let index = 0; index < 7; index += 1) await store.set(`k${index}`, index, 1_000);
    await store.set('live', 1, 60_000);
    now += 1_000;
    expect(await store.purgeExpired(undefined, { batch: 3 })).toBe(7);
    expect(await store.get('live')).toBe(1);
  });

  it('runs the handler once for concurrent requests with one key', async () => {
    let runs = 0;
    const app = createApp().register(
      createModule('', { access: 'public' })
        .use(idempotency({ store: new D1TtlStore({ database: counted, table }), principal: false }))
        .post('/pay', { handler: () => ({ run: (runs += 1) }) }),
    );
    const send = async () => app.fetch(new Request('https://t.example/pay', { method: 'POST', body: '{}', headers: { 'idempotency-key': 'k' } }));
    const statuses = (await Promise.all(Array.from({ length: 10 }, send))).map((each) => each.status);
    expect(runs).toBe(1);
    expect(statuses.every((status) => status === 200 || status === 409)).toBe(true);
    expect(await (await send()).json()).toEqual({ run: 1 });
  });
});

describe('D1SessionStore on workerd', () => {
  it('extend moves the expiry, keeps the record and does not undo a concurrent touch', async () => {
    const now = 1_700_000_000_000;
    const store = new D1SessionStore({ database: counted, now: () => now });
    const record: SessionRecord = { data: { v: 1, text: 'a\u0000b é' }, userId: 'u', createdAt: now, expiresAt: now + 1_000, absoluteExpiresAt: now + 9_000 };
    await store.set('k', record);
    const updated = { ...record, data: { v: 2, text: 'a\u0000b é' } };
    for (let round = 0; round < 10; round += 1) {
      const expiresAt = now + 2_000 + round;
      expect(await Promise.all([store.extend('k', expiresAt), store.touch('k', updated), store.extend('k', expiresAt)])).toEqual([true, true, true]);
      expect((await store.get('k'))?.data).toEqual(updated.data);
    }
    expect(await store.extend('k', now + 5_000)).toBe(true);
    expect(await store.get('k')).toEqual({ ...updated, expiresAt: now + 5_000 });
    expect(await store.deleteByUser('u')).toBe(1);
    expect(await store.extend('k', now + 5_000)).toBe(false);
  });
});
