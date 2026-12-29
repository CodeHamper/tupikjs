import { DatabaseSync } from 'node:sqlite';
import type { SQLInputValue } from 'node:sqlite';
import {
  D1SessionStore,
  D1TtlStore,
  DurableObjectRateLimitStore,
  KVSessionStore,
  KVTtlStore,
  MemorySessionStore,
  MemoryStore,
  MemoryTtlStore,
  RateLimitDurableObject,
} from '@tupik/middleware';
import type { D1DatabaseLike, D1PreparedStatementLike, DurableObjectNamespaceLike, DurableObjectStorageLike, KVNamespaceLike } from '@tupik/middleware';
import { describe, expect, it } from 'vitest';
import { rateLimitStoreContract, sessionStoreContract, ttlStoreContract } from '../index.js';
import type { AdapterContractCase, RateLimitStoreAdapter, SessionRecordShape, SessionStoreAdapter } from '../index.js';

/** One turn of the event loop, as a call to a remote store takes: concurrent calls interleave there. */
const turn = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

function sqliteD1(schema: string): D1DatabaseLike {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(schema);
  const make = (query: string, args: readonly SQLInputValue[]): D1PreparedStatementLike => ({
    bind: (...values) => make(query, values as SQLInputValue[]),
    first: async <T,>() => {
      await turn();
      return (sqlite.prepare(query).get(...args) ?? null) as T | null;
    },
    run: async () => {
      await turn();
      return { meta: { changes: Number(sqlite.prepare(query).run(...args).changes) } };
    },
  });
  return { prepare: (query) => make(query, []) };
}

/** Workers KV on the clock of the case. */
function memoryKv(now: () => number): KVNamespaceLike {
  const entries = new Map<string, { value: string; expiresAt: number }>();
  return {
    get: async (key) => {
      await turn();
      const entry = entries.get(key);
      return entry !== undefined && entry.expiresAt > now() ? entry.value : null;
    },
    put: async (key, value, options) => {
      await turn();
      entries.set(key, { value, expiresAt: now() + (options?.expirationTtl ?? Number.POSITIVE_INFINITY) * 1000 });
    },
    delete: async (key) => {
      await turn();
      entries.delete(key);
    },
    list: async (options) => ({
      keys: [...entries.keys()].filter((name) => name.startsWith(options?.prefix ?? '')).map((name) => ({ name })),
      list_complete: true,
    }),
  };
}

function durableObjects(now: () => number): DurableObjectNamespaceLike<string> {
  const objects = new Map<string, RateLimitDurableObject>();
  const storage = (): DurableObjectStorageLike => {
    const values = new Map<string, unknown>();
    return {
      get: async <T,>(key: string) => (await turn(), values.get(key) as T | undefined),
      put: async (key, value) => (await turn(), void values.set(key, value)),
      delete: async (key) => values.delete(key),
      list: async <T,>() => new Map(values as Map<string, T>),
      getAlarm: async () => null,
      setAlarm: async () => undefined,
    };
  };
  return {
    idFromName: (name) => name,
    get: (id) => {
      const object = objects.get(id) ?? new RateLimitDurableObject({ storage: storage() }, undefined, { now });
      objects.set(id, object);
      return object;
    },
  };
}

function register(name: string, cases: readonly AdapterContractCase[]): void {
  describe(name, () => {
    it.each(cases.map((each) => [each.name, each] as const))('%s', (_name, each) => each.run());
  });
}

register('ttlStoreContract: MemoryTtlStore', ttlStoreContract({ create: (now) => new MemoryTtlStore({ now }) }));
register('ttlStoreContract: D1TtlStore', ttlStoreContract({ create: (now) => new D1TtlStore({ database: sqliteD1(D1TtlStore.schema()), now }) }));
register(
  'ttlStoreContract: D1TtlStore, compact table',
  ttlStoreContract({ create: (now) => new D1TtlStore({ database: sqliteD1(D1TtlStore.schema('tupik_kv', { compact: true })), now }) }),
);
// KV has no conditional write: the README says so, and the cases that need one are left out.
register('ttlStoreContract: KVTtlStore', ttlStoreContract({ create: (now) => new KVTtlStore({ namespace: memoryKv(now), now }), atomicAdd: false }));

register('sessionStoreContract: MemorySessionStore', sessionStoreContract({ create: (now) => new MemorySessionStore({ now }) }));
register('sessionStoreContract: D1SessionStore', sessionStoreContract({ create: (now) => new D1SessionStore({ database: sqliteD1(D1SessionStore.schema()), now }) }));
register('sessionStoreContract: KVSessionStore', sessionStoreContract({ create: (now) => new KVSessionStore({ namespace: memoryKv(now), now }), atomic: false }));

register('rateLimitStoreContract: MemoryStore', rateLimitStoreContract({ create: (now) => new MemoryStore({ now }) }));
register('rateLimitStoreContract: DurableObjectRateLimitStore', rateLimitStoreContract({ create: (now) => new DurableObjectRateLimitStore({ namespace: durableObjects(now), now }) }));

/** Names of the cases that reject. */
async function failing(cases: readonly AdapterContractCase[]): Promise<string[]> {
  const outcomes = await Promise.allSettled(cases.map((each) => each.run()));
  return cases.filter((_, index) => outcomes[index]?.status === 'rejected').map((each) => each.name);
}

describe('the atomic cases refuse a store that reads and then writes', () => {
  it('KV: add, touch and extend', async () => {
    expect(await failing(ttlStoreContract({ create: (now) => new KVTtlStore({ namespace: memoryKv(now), now }) }))).toEqual([
      'add is atomic: of several concurrent calls for one key, exactly one answers true',
      'add is atomic on an expired key: exactly one concurrent call takes it over',
    ]);
    expect(await failing(sessionStoreContract({ create: (now) => new KVSessionStore({ namespace: memoryKv(now), now }) }))).toEqual([
      'extend is atomic: next to a concurrent touch, the data of the touch stays',
      'touch and extend are atomic: next to a concurrent delete, the session stays deleted',
    ]);
  });

  it('setIf that compares and then writes', async () => {
    const create = (now: () => number) => {
      const base = new MemoryTtlStore({ now });
      const holds = async (key: string, expected: unknown): Promise<boolean> => {
        const same = JSON.stringify(base.get(key)) === JSON.stringify(expected);
        await turn();
        return same;
      };
      return Object.assign(base, {
        setIf: async (key: string, expected: unknown, value: unknown, ttlMs: number) => (await holds(key, expected)) && (base.set(key, value, ttlMs), true),
        deleteIf: async (key: string, expected: unknown) => (await holds(key, expected)) && (base.delete(key), true),
      }) as never;
    };
    expect(await failing(ttlStoreContract({ create }))).toEqual([
      'setIf, when the store has it, is atomic: of several concurrent calls, exactly one answers true',
      'setIf and deleteIf, when the store has them, never both succeed over one value',
    ]);
  });
});

describe('planted defects of a session store', () => {
  const memory = (now: () => number) => new MemorySessionStore({ now });
  /** `memory` with some methods replaced. */
  const with_ = (base: MemorySessionStore, methods: Partial<SessionStoreAdapter>): SessionStoreAdapter => ({
    get: (key) => base.get(key) as SessionRecordShape | undefined,
    set: (key, record) => base.set(key, record),
    delete: (key) => base.delete(key),
    destroy: (key, record) => base.destroy(key, record),
    deleteByUser: (userId) => base.deleteByUser(userId),
    touch: (key, record) => base.touch(key, record),
    extend: (key, expiresAt) => base.extend(key, expiresAt),
    rotate: (key, newKey) => base.rotate(key, newKey) as SessionRecordShape | undefined,
    ...methods,
  });

  const defects: ReadonlyArray<[string, (now: () => number) => SessionStoreAdapter, string]> = [
    ['never expires', () => memory(() => 0), 'a record is live before expiresAt and reads as undefined after it'],
    ['touch creates a record', (now) => { const base = memory(now); return with_(base, { touch: (key, record) => (base.set(key, record), true) }); }, 'touch, when the store has it, replaces a live record and never creates one'],
    ['extend revives an expired record', () => { const base = memory(() => 0); return with_(base, {}); }, 'extend, when the store has it, moves the expiry of a live record and nothing else'],
    ['extend moves a column that get does not read', (now) => { const base = memory(now); return with_(base, { extend: (key) => base.get(key) !== undefined }); }, 'extend, when the store has it, moves the expiry of a live record and nothing else'],
    [
      'extend drops the user',
      (now) => {
        const base = memory(now);
        return with_(base, {
          extend: (key, expiresAt) => {
            const { userId: _dropped, ...rest } = base.get(key) ?? {};
            return 'data' in rest && base.touch(key, { ...(rest as SessionRecordShape), expiresAt });
          },
        });
      },
      'extend, when the store has it, leaves the session in the index of its user',
    ],
    ['rotate leaves the old key', (now) => {
      const base = memory(now);
      return with_(base, { rotate: (key, newKey) => { const record = base.get(key); if (record !== undefined) base.set(newKey, record); return record as SessionRecordShape | undefined; } });
    }, 'rotate, when the store has it, moves a live record to the new key and nothing else'],
    ['rotate drops the user', (now) => {
      const base = memory(now);
      return with_(base, {
        rotate: (key, newKey) => {
          const record = base.rotate(key, newKey);
          if (record === undefined) return undefined;
          const { userId: _dropped, ...rest } = record;
          base.set(newKey, rest);
          return record as SessionRecordShape;
        },
      });
    }, 'rotate, when the store has it, leaves the session in the index of its user'],
    ...['rotate is atomic: a concurrent touch moves along or is refused, and one of two rotations wins', 'rotate is atomic: next to a concurrent deleteByUser, no session is left'].map(
      (expected): [string, (now: () => number) => SessionStoreAdapter, string] => ['rotate reads, writes and then deletes', (now) => {
        const base = memory(now);
        return with_(base, {
          rotate: async (key, newKey) => {
            const record = base.get(key);
            await turn();
            if (record === undefined) return undefined;
            base.set(newKey, record);
            base.delete(key);
            return record as SessionRecordShape;
          },
        });
      }, expected],
    ),
    ['deleteByUser ignores the user', (now) => { const base = memory(now); return with_(base, { deleteByUser: () => 0 }); }, 'deleteByUser removes every session of that user and of nobody else'],
    ['deletes by the prefix of the user', (now) => {
      const base = memory(now);
      const users = new Set<string>();
      return with_(base, {
        set: (key, record) => (record.userId !== undefined && users.add(record.userId), base.set(key, record)),
        deleteByUser: (userId) => [...users].filter((each) => each.startsWith(userId)).reduce((count, each) => count + base.deleteByUser(each), 0),
      });
    }, 'deleteByUser removes every session of that user and of nobody else'],
    ['destroy goes by the key alone', (now) => { const base = memory(now); return with_(base, { destroy: (key) => base.delete(key) }); }, 'destroy, when the store has it, ends that session under any key, and no other'],
    ['destroy ends every session of the user', (now) => {
      const base = memory(now);
      return with_(base, { destroy: (_key, record) => void base.deleteByUser(record.userId ?? '') });
    }, 'destroy, when the store has it, ends that session under any key, and no other'],
    ['destroy looks for the moved record before it deletes the key', (now) => {
      const base = memory(now);
      return with_(base, {
        destroy: async (key, record) => {
          const moved = base.get('n');
          await turn();
          base.delete(key);
          if (moved?.lineage === record.lineage) base.delete('n');
        },
      });
    }, 'destroy is atomic: next to concurrent rotations, no session is left'],
    ['delete does nothing', (now) => with_(memory(now), { delete: () => undefined }), 'delete removes one session'],
  ];
  it.each(defects)('%s', async (_defect, create, expected) => {
    expect(await failing(sessionStoreContract({ create }))).toContain(expected);
  });

  it('a store without destroy, touch, extend and rotate passes', async () => {
    const create = (now: () => number): SessionStoreAdapter => {
      const { destroy: _destroy, touch: _touch, extend: _extend, rotate: _rotate, ...basic } = with_(memory(now), {});
      return basic;
    };
    expect(await failing(sessionStoreContract({ create }))).toEqual([]);
  });
});

describe('planted defects of a rate limit store', () => {
  const defects: ReadonlyArray<[string, (now: () => number) => RateLimitStoreAdapter, string]> = [
    ['get counts a hit', (now) => { const base = new MemoryStore({ now }); return { increment: (key, windowMs) => base.increment(key, windowMs), get: (key) => (base.get(key) === undefined ? undefined : base.increment(key, 1)) }; }, 'increment counts from 1, and get reads without counting'],
    ['each hit moves the end of the window', (now) => {
      const base = new MemoryStore({ now });
      return { get: (key) => base.get(key), increment: (key, windowMs) => ({ ...base.increment(key, windowMs), resetAt: now() + windowMs }) };
    }, 'the window is fixed: later hits do not move its end'],
    ['the window never ends', () => new MemoryStore({ now: () => 0 }), 'a new window opens once the first one ended'],
    ['keys fold case', (now) => { const base = new MemoryStore({ now }); return { get: (key) => base.get(key.toLowerCase()), increment: (key, windowMs) => base.increment(key.toLowerCase(), windowMs) }; }, 'keys are counted apart'],
    ['reads and then writes', (now) => {
      const entries = new Map<string, { count: number; resetAt: number }>();
      const live = (key: string) => { const entry = entries.get(key); return entry !== undefined && entry.resetAt > now() ? entry : undefined; };
      return {
        get: live,
        increment: async (key, windowMs) => {
          const current = live(key) ?? { count: 0, resetAt: now() + windowMs };
          await turn();
          const next = { ...current, count: current.count + 1 };
          entries.set(key, next);
          return next;
        },
      };
    }, 'increment is atomic: concurrent hits all count'],
    ['opens a new window with a read and a later write', (now) => {
      // Counts atomically inside a live window; only the hit that finds no window reads, waits and writes.
      const entries = new Map<string, { count: number; resetAt: number }>();
      const live = (key: string) => { const entry = entries.get(key); return entry !== undefined && entry.resetAt > now() ? entry : undefined; };
      return {
        get: (key) => { const entry = live(key); return entry === undefined ? undefined : { ...entry }; },
        increment: async (key, windowMs) => {
          const current = live(key);
          if (current !== undefined) { current.count += 1; return { ...current }; }
          await turn();
          const opened = { count: 1, resetAt: now() + windowMs };
          entries.set(key, opened);
          return { ...opened };
        },
      };
    }, 'increment is atomic when a window ended: concurrent hits share the new one'],
  ];
  it.each(defects)('%s', async (_defect, create, expected) => {
    expect(await failing(rateLimitStoreContract({ create }))).toContain(expected);
  });

  it('atomic: false leaves the concurrent cases out', async () => {
    const [, racy] = defects.find(([defect]) => defect === 'reads and then writes') ?? [];
    if (racy === undefined) throw new Error('no defect');
    expect(await failing(rateLimitStoreContract({ create: racy, atomic: false }))).toEqual([]);
  });
});
