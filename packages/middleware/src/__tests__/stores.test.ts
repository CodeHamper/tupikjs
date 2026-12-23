import { describe, expect, it } from 'vitest';
import {
  D1SessionStore,
  D1TtlStore,
  KVSessionStore,
  KVTtlStore,
  MemorySessionStore,
  MemoryTtlStore,
} from '../index.js';
import type { SessionRecord, SessionStore, TtlStore } from '../index.js';
import { SqliteD1, FakeKV } from './fakes.js';

const record = (userId: string | undefined, expiresAt: number): SessionRecord => ({
  data: { theme: 'dark' },
  ...(userId === undefined ? {} : { userId }),
  createdAt: 0,
  expiresAt,
  absoluteExpiresAt: expiresAt + 1000,
});

function sessionContract(name: string, make: (clock: { now: number }) => SessionStore): void {
  describe(name, () => {
    it('stores, expires, deletes and revokes by user', async () => {
      const clock = { now: 0 };
      const store = make(clock);
      await store.set('a', record('u1', 120_000));
      await store.set('b', record('u1', 120_000));
      await store.set('c', record('u2', 120_000));
      await store.set('d', record(undefined, 120_000));
      expect(await store.get('a')).toEqual(record('u1', 120_000));
      expect(await store.deleteByUser('u1')).toBe(2);
      expect(await store.get('a')).toBeUndefined();
      expect(await store.get('b')).toBeUndefined();
      expect(await store.get('c')).toBeDefined();
      await store.delete('c');
      expect(await store.get('c')).toBeUndefined();
      clock.now = 200_000;
      expect(await store.get('d')).toBeUndefined();
    });
  });
}

sessionContract('MemorySessionStore', (clock) => new MemorySessionStore({ now: () => clock.now }));
sessionContract('KVSessionStore', (clock) => new KVSessionStore({ namespace: new FakeKV(clock), now: () => clock.now }));
sessionContract('D1SessionStore', (clock) => new D1SessionStore({ database: new SqliteD1(), now: () => clock.now }));

function ttlContract(name: string, make: (clock: { now: number }) => TtlStore, atomic: boolean): void {
  describe(name, () => {
    it('adds only when absent or expired, sets, reads and deletes', async () => {
      const clock = { now: 0 };
      const store = make(clock);
      expect(await store.add('k', { v: 1 }, 60_000)).toBe(true);
      if (atomic) expect(await store.add('k', { v: 2 }, 60_000)).toBe(false);
      expect(await store.get('k')).toEqual({ v: 1 });
      await store.set('k', { v: 3 }, 60_000);
      expect(await store.get('k')).toEqual({ v: 3 });
      clock.now = 61_000;
      expect(await store.get('k')).toBeUndefined();
      expect(await store.add('k', { v: 4 }, 60_000)).toBe(true);
      await store.delete('k');
      expect(await store.get('k')).toBeUndefined();
    });
  });
}

ttlContract('MemoryTtlStore', (clock) => new MemoryTtlStore({ now: () => clock.now }), true);
ttlContract('KVTtlStore', (clock) => new KVTtlStore({ namespace: new FakeKV(clock) }), true);
ttlContract('D1TtlStore', (clock) => new D1TtlStore({ database: new SqliteD1(), now: () => clock.now }), true);

describe('store details', () => {
  it('KV keeps the 60 s minimum TTL and pages through the user index', async () => {
    const kv = new FakeKV({ now: 0 }, 1);
    const store = new KVSessionStore({ namespace: kv, prefix: 'app:' });
    await store.set('a', record('u:1', 1000));
    await store.set('b', record('u:1', 1000));
    expect(Math.min(...kv.ttls)).toBe(60);
    expect([...kv.data.keys()].every((key) => key.startsWith('app:'))).toBe(true);
    expect(await store.deleteByUser('u:1')).toBe(2);
    expect(kv.data.size).toBe(0);
  });

  it('D1 stores expose the schema, validate the table and purge expired rows', async () => {
    expect(D1SessionStore.schema()).toContain('CREATE TABLE IF NOT EXISTS tupik_sessions');
    expect(D1TtlStore.schema('cache')).toContain('CREATE TABLE IF NOT EXISTS cache');
    expect(() => new D1SessionStore({ database: new SqliteD1(), table: 'x; DROP' })).toThrow(TypeError);
    const clock = { now: 0 };
    const db = new SqliteD1();
    const store = new D1SessionStore({ database: db, now: () => clock.now });
    await store.set('a', record('u', 10));
    clock.now = 20;
    expect(await store.purgeExpired()).toBe(1);
  });

  it.each([
    ['D1TtlStore', D1TtlStore.schema()],
    ['D1TtlStore, compact table', D1TtlStore.schema('tupik_kv', { compact: true })],
  ])('%s purges expired rows in bounded statements and keeps the live ones', async (_name, schema) => {
    const clock = { now: 0 };
    const database = new SqliteD1(schema);
    const store = new D1TtlStore({ database, now: () => clock.now });
    for (let index = 0; index < 25; index += 1) await store.set(`old-${index}`, index, 10);
    await store.set('live', 1, 1_000);
    clock.now = 10;
    database.log.length = 0;
    expect(await store.purgeExpired(undefined, { batch: 10 })).toBe(25);
    expect(database.log).toHaveLength(3);
    expect(database.rows('tupik_kv').map((row) => row['key'])).toEqual(['live']);
    expect(await store.purgeExpired()).toBe(0);
    for (const batch of [0, -1, 1.5, Number.NaN]) await expect(store.purgeExpired(undefined, { batch })).rejects.toThrow(RangeError);
  });

  it('the compact table of D1TtlStore has no rowid and no second index', () => {
    const database = new SqliteD1(D1TtlStore.schema('small', { compact: true }));
    const objects = database.sqlite.prepare("SELECT type, name FROM sqlite_schema WHERE sql IS NOT NULL").all();
    expect(objects.map((each) => ({ ...each }))).toEqual([{ type: 'table', name: 'small' }]);
    expect(() => database.sqlite.prepare('SELECT rowid FROM small').all()).toThrow(/no such column/);
    expect(() => D1TtlStore.schema('x; DROP', { compact: true })).toThrow(TypeError);
  });

  it('resolves bindings from env per request and fails loudly without them', async () => {
    const kv = new FakeKV();
    const store = new KVTtlStore({ namespace: (env) => (env as { KV?: FakeKV }).KV });
    await store.set('k', 1, 60_000, { env: { KV: kv } });
    expect(await store.get('k', { env: { KV: kv } })).toBe(1);
    await expect(store.get('k', { env: {} })).rejects.toThrow(/binding not found/);
  });

  it('ignores corrupted rows', async () => {
    const kv = new FakeKV();
    await kv.put('s:x', 'not json');
    expect(await new KVSessionStore({ namespace: kv }).get('x')).toBeUndefined();
  });

  it('MemoryTtlStore bounds growth', async () => {
    const store = new MemoryTtlStore({ maxEntries: 2 });
    await store.set('a', 1, 1000);
    await store.set('b', 1, 1000);
    await store.set('c', 1, 1000);
    expect(await store.get('a')).toBeUndefined();
    expect(await store.get('c')).toBe(1);
  });
});

describe.each([
  ['MemorySessionStore', (clock: { now: number }) => new MemorySessionStore({ now: () => clock.now })],
  ['D1SessionStore', (clock: { now: number }) => new D1SessionStore({ database: new SqliteD1(), now: () => clock.now })],
  ['KVSessionStore', (clock: { now: number }) => new KVSessionStore({ namespace: new FakeKV(clock), now: () => clock.now })],
] as const)('%s touch()', (_name, make) => {
  it('replaces a live record and reports true', async () => {
    const clock = { now: 0 };
    const store = make(clock);
    await store.set('a', record('u1', 120_000));
    expect(await store.touch?.('a', { ...record('u1', 240_000), data: { theme: 'light' } })).toBe(true);
    expect(await store.get('a')).toEqual({ ...record('u1', 240_000), data: { theme: 'light' } });
    expect(await store.deleteByUser('u1')).toBe(1);
  });

  it('never creates a record: absent or expired keys stay absent and report false', async () => {
    const clock = { now: 0 };
    const store = make(clock);
    expect(await store.touch?.('missing', record('u1', 120_000))).toBe(false);
    expect(await store.get('missing')).toBeUndefined();
    expect(await store.deleteByUser('u1')).toBe(0);
    await store.set('old', record('u1', 60_000));
    clock.now = 61_000;
    expect(await store.touch?.('old', record('u1', 240_000))).toBe(false);
    expect(await store.get('old')).toBeUndefined();
  });
});

describe.each([
  ['MemorySessionStore', (clock: { now: number }) => new MemorySessionStore({ now: () => clock.now })],
  ['D1SessionStore', (clock: { now: number }) => new D1SessionStore({ database: new SqliteD1(), now: () => clock.now })],
  ['KVSessionStore', (clock: { now: number }) => new KVSessionStore({ namespace: new FakeKV(clock), now: () => clock.now })],
] as const)('%s extend()', (_name, make) => {
  it('moves the expiry and keeps the rest of the record, whatever text it holds', async () => {
    const clock = { now: 0 };
    const store = make(clock);
    const data = { text: 'a\u0000b "quoted" \\ \ud800 é 🌩', none: null, nested: [1.5, { deep: true }] };
    await store.set('a', { ...record('u1', 120_000), data });
    expect(await store.extend('a', 1_700_000_000_123)).toBe(true);
    clock.now = 200_000;
    expect(await store.get('a')).toEqual({ ...record('u1', 120_000), data, expiresAt: 1_700_000_000_123 });
    expect(await store.deleteByUser('u1')).toBe(1);
  });

  it('reports false for an absent or expired key and creates nothing', async () => {
    const clock = { now: 0 };
    const store = make(clock);
    expect(await store.extend('missing', 120_000)).toBe(false);
    expect(await store.get('missing')).toBeUndefined();
    await store.set('old', record('u1', 60_000));
    clock.now = 60_000;
    expect(await store.extend('old', 240_000)).toBe(false);
    expect(await store.get('old')).toBeUndefined();
  });
});

describe('D1SessionStore extend() is one conditional UPDATE', () => {
  it('writes the column and the JSON record in the same statement', async () => {
    const database = new SqliteD1();
    const store = new D1SessionStore({ database, now: () => 0 });
    await store.set('a', record('u1', 120_000));
    database.log.length = 0;
    expect(await store.extend('a', 240_000)).toBe(true);
    expect(database.log).toHaveLength(1);
    const [row] = database.rows('tupik_sessions');
    expect(row?.['expires_at']).toBe(240_000);
    expect(JSON.parse(String(row?.['record']))).toEqual({ ...record('u1', 120_000), expiresAt: 240_000 });
  });
});

describe('D1SessionStore touch() is one conditional UPDATE', () => {
  it('issues a single UPDATE guarded by the key and the expiry', async () => {
    const clock = { now: 0 };
    const database = new SqliteD1();
    const store = new D1SessionStore({ database, now: () => clock.now });
    await store.set('a', record('u1', 120_000));
    database.log.length = 0;
    expect(await store.touch?.('a', record('u1', 240_000))).toBe(true);
    expect(database.log).toEqual([expect.stringMatching(/^UPDATE tupik_sessions SET user_id = \?2, record = \?3, expires_at = \?4 WHERE key = \?1 AND expires_at > \?5$/)]);
  });
});
