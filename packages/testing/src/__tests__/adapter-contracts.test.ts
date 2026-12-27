import { MemorySessionStore, MemoryStore, MemoryTtlStore } from '@tupik/middleware';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { rateLimitStoreContract, sessionStoreContract, storageContract, ttlStoreContract } from '../index.js';
import type { AdapterContractCase, StorageAdapter, TtlStoreAdapter } from '../index.js';

interface Entry {
  value: unknown;
  expiresAt: number | undefined;
}

/** A correct key/value storage over a Map, on the injected clock. */
function memoryStorage(now: () => number): StorageAdapter & { keys(prefix?: string): Promise<string[]> } {
  const entries = new Map<string, Entry>();
  const live = (key: string): Entry | undefined => {
    const entry = entries.get(key);
    if (entry === undefined) return undefined;
    if (entry.expiresAt !== undefined && now() >= entry.expiresAt) {
      entries.delete(key);
      return undefined;
    }
    return entry;
  };
  return {
    get: async (key) => live(key)?.value,
    set: async (key, value, options) => {
      entries.set(key, { value, expiresAt: options?.ttlMs === undefined ? undefined : now() + options.ttlMs });
    },
    delete: async (key) => live(key) !== undefined && entries.delete(key),
    clear: async () => entries.clear(),
    keys: async (prefix = '') => [...entries.keys()].filter((key) => live(key) !== undefined && key.startsWith(prefix)),
  };
}

/** A correct TTL store over a Map, on the injected clock. */
function memoryTtlStore(now: () => number): TtlStoreAdapter {
  const entries = new Map<string, { value: unknown; expiresAt: number }>();
  const store: TtlStoreAdapter = {
    get: (key) => {
      const entry = entries.get(key);
      return entry !== undefined && entry.expiresAt > now() ? entry.value : undefined;
    },
    add: (key, value, ttlMs) => {
      if (store.get(key) !== undefined) return false;
      entries.set(key, { value, expiresAt: now() + ttlMs });
      return true;
    },
    set: (key, value, ttlMs) => void entries.set(key, { value, expiresAt: now() + ttlMs }),
    delete: (key) => void entries.delete(key),
  };
  return store;
}

/** Names of the cases that reject. */
async function failing(cases: readonly AdapterContractCase[]): Promise<string[]> {
  const failed: string[] = [];
  for (const each of cases) {
    try {
      await each.run();
    } catch (error) {
      expect(error).toBeInstanceOf(Error);
      failed.push(each.name);
    }
  }
  return failed;
}

/**
 * The options for an adapter on a clock of its own, on a slow machine: each wait takes almost half a TTL longer than
 * asked, the most the cases allow.
 */
function slowMachine<T>(create: (now: () => number) => T): { create: () => T; elapse: (ms: number) => void; ttlMs: number } {
  let clock = 5_000;
  return { create: () => create(() => clock), elapse: (ms) => void (clock += ms + 499), ttlMs: 1000 };
}

describe('storageContract', () => {
  it('passes for a correct storage, with unique case names', async () => {
    const cases = storageContract({ create: memoryStorage });
    expect(cases.length).toBeGreaterThanOrEqual(8);
    expect(new Set(cases.map((each) => each.name)).size).toBe(cases.length);
    expect(await failing(cases)).toEqual([]);
  });

  it('passes for a storage without keys()', async () => {
    const create = (now: () => number): StorageAdapter => {
      const { get, set, delete: remove, clear } = memoryStorage(now);
      return { get, set, delete: remove, clear };
    };
    expect(await failing(storageContract({ create }))).toEqual([]);
  });

  /** One fault each: the contract must name the rule that was broken. */
  const faults: ReadonlyArray<[string, (now: () => number) => StorageAdapter, string]> = [
    [
      'never expires',
      (now) => {
        const base = memoryStorage(now);
        return { ...base, set: (key, value) => base.set(key, value) };
      },
      'an entry with ttlMs reads as undefined once the time has passed',
    ],
    [
      'expires entries written without ttlMs',
      (now) => {
        const base = memoryStorage(now);
        return { ...base, set: (key, value, options) => base.set(key, value, { ttlMs: options?.ttlMs ?? 10 }) };
      },
      'an entry without ttlMs does not expire',
    ],
    [
      'delete always answers true',
      (now) => {
        const base = memoryStorage(now);
        return { ...base, delete: async (key) => ((await base.delete(key)), true) };
      },
      'delete reports whether a live entry was removed',
    ],
    [
      'clear does nothing',
      (now) => ({ ...memoryStorage(now), clear: async () => undefined }),
      'clear removes every entry',
    ],
    [
      'one slot for every key',
      (now) => {
        const base = memoryStorage(now);
        return { ...base, get: () => base.get('k'), set: (_key, value, options) => base.set('k', value, options) };
      },
      'keys do not affect each other',
    ],
    [
      'keys() lists expired entries',
      (now) => {
        const base = memoryStorage(now);
        const seen = new Set<string>();
        return {
          ...base,
          set: (key, value, options) => (seen.add(key), base.set(key, value, options)),
          delete: (key) => (seen.delete(key), base.delete(key)),
          clear: () => (seen.clear(), base.clear()),
          keys: async (prefix = '') => [...seen].filter((key) => key.startsWith(prefix)),
        };
      },
      'keys(), when the storage has it, lists live keys and filters by prefix',
    ],
    [
      'get returns null for a missing key',
      (now) => {
        const base = memoryStorage(now);
        return { ...base, get: async (key) => (await base.get(key)) ?? null };
      },
      'a missing key reads as undefined',
    ],
    [
      'renews with 0.4 of the TTL when set replaces a live value',
      (now) => {
        const base = memoryStorage(now);
        return {
          ...base,
          set: async (key, value, options) => {
            const ttlMs = options?.ttlMs;
            const renews = ttlMs !== undefined && (await base.get(key)) !== undefined;
            await base.set(key, value, renews ? { ttlMs: 0.4 * ttlMs } : options);
          },
        };
      },
      'set replaces the expiry along with the value',
    ],
  ];

  it.each(faults)('catches a storage that %s', async (_label, create, expected) => {
    expect(await failing(storageContract({ create }))).toContain(expected);
    expect(await failing(storageContract(slowMachine(create)))).toContain(expected);
  });

  it('passes for a correct storage when every wait takes almost half a TTL longer', async () => {
    expect(await failing(storageContract(slowMachine(memoryStorage)))).toEqual([]);
  });

  it('uses elapse and ttlMs for an adapter on its own clock', async () => {
    let clock = 5_000;
    const waits: number[] = [];
    const cases = storageContract({
      create: () => memoryStorage(() => clock),
      elapse: (ms) => {
        waits.push(ms);
        clock += ms;
      },
      ttlMs: 40,
    });
    expect(await failing(cases)).toEqual([]);
    expect(waits.length).toBeGreaterThan(0);
    expect(Math.max(...waits)).toBeLessThanOrEqual(80);
  });

  it('rejects a ttlMs that cannot be halved into whole milliseconds', () => {
    for (const ttlMs of [0, 1, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(() => storageContract({ create: memoryStorage, ttlMs })).toThrow(RangeError);
      expect(() => ttlStoreContract({ create: memoryTtlStore, ttlMs })).toThrow(RangeError);
    }
  });
});

describe('ttlStoreContract', () => {
  it('passes for a correct store, sync or async', async () => {
    const cases = ttlStoreContract({ create: memoryTtlStore });
    expect(cases.length).toBeGreaterThanOrEqual(8);
    expect(new Set(cases.map((each) => each.name)).size).toBe(cases.length);
    expect(await failing(cases)).toEqual([]);

    const asyncStore = (now: () => number): TtlStoreAdapter => {
      const base = memoryTtlStore(now);
      return {
        get: async (key) => base.get(key),
        add: async (key, value, ttlMs) => base.add(key, value, ttlMs),
        set: async (key, value, ttlMs) => base.set(key, value, ttlMs),
        delete: async (key) => base.delete(key),
      };
    };
    expect(await failing(ttlStoreContract({ create: async (now) => asyncStore(now) }))).toEqual([]);
  });

  const faults: ReadonlyArray<[string, (now: () => number) => TtlStoreAdapter, string]> = [
    [
      'lets add overwrite a live key',
      (now) => {
        const base = memoryTtlStore(now);
        return { ...base, add: (key, value, ttlMs) => (base.set(key, value, ttlMs), true) };
      },
      'add on a live key answers false and keeps the stored value',
    ],
    [
      'never expires',
      (now) => memoryTtlStore(() => now() * 0),
      'a value reads as undefined once its TTL has passed',
    ],
    [
      'refuses add after the key expired',
      (now) => {
        const base = memoryTtlStore(now);
        const everAdded = new Set<string>();
        return {
          ...base,
          add: (key, value, ttlMs) => {
            if (everAdded.has(key)) return false;
            everAdded.add(key);
            return base.add(key, value, ttlMs);
          },
        };
      },
      'add on an expired key stores the new value and answers true',
    ],
    [
      'keeps the first expiry when set replaces a value',
      (now) => {
        const base = memoryTtlStore(now);
        const firstExpiry = new Map<string, number>();
        return {
          ...base,
          set: (key, value, ttlMs) => {
            const expiry = firstExpiry.get(key) ?? now() + ttlMs;
            firstExpiry.set(key, expiry);
            return base.set(key, value, Math.max(0, expiry - now()));
          },
        };
      },
      'set replaces the value and starts a new TTL',
    ],
    [
      'renews with 0.4 of the TTL when set replaces a live value',
      (now) => {
        const base = memoryTtlStore(now);
        return { ...base, set: (key, value, ttlMs) => base.set(key, value, base.get(key) === undefined ? ttlMs : 0.4 * ttlMs) };
      },
      'set replaces the value and starts a new TTL',
    ],
    [
      'renews with 0.4 of the TTL in setIf',
      (now) => {
        const base = new MemoryTtlStore({ now });
        return {
          get: (key) => base.get(key),
          add: (key, value, ttlMs) => base.add(key, value, ttlMs),
          set: (key, value, ttlMs) => base.set(key, value, ttlMs),
          delete: (key) => base.delete(key),
          setIf: (key, expected, value, ttlMs) => base.setIf(key, expected, value, 0.4 * ttlMs),
        };
      },
      'setIf, when the store has it, writes only over a live value equal to the expected one',
    ],
    [
      'expires entries early',
      (now) => {
        const base = memoryTtlStore(now);
        return { ...base, add: (key, value, ttlMs) => base.add(key, value, 0.4 * ttlMs), set: (key, value, ttlMs) => base.set(key, value, 0.4 * ttlMs) };
      },
      'a value is live before its TTL has passed',
    ],
    [
      'lets a refused add extend the life of the stored value',
      (now) => {
        const base = memoryTtlStore(now);
        return { ...base, add: async (key, value, ttlMs) => (await base.add(key, value, ttlMs)) || (await base.set(key, await base.get(key), ttlMs), false) };
      },
      'add on a live key answers false and keeps the stored value',
    ],
    [
      'does not delete',
      (now) => ({ ...memoryTtlStore(now), delete: () => undefined }),
      'delete removes the value, and a missing key is not an error',
    ],
    [
      'reads then writes in add (two racing callers both win)',
      (now) => {
        const base = memoryTtlStore(now);
        return {
          ...base,
          add: async (key, value, ttlMs) => {
            const taken = base.get(key) !== undefined;
            await Promise.resolve();
            if (taken) return false;
            await base.set(key, value, ttlMs);
            return true;
          },
        };
      },
      'add is atomic: of several concurrent calls for one key, exactly one answers true',
    ],
  ];

  it.each(faults)('catches a store that %s', async (_label, create, expected) => {
    expect(await failing(ttlStoreContract({ create }))).toContain(expected);
    expect(await failing(ttlStoreContract(slowMachine(create)))).toContain(expected);
  });

  it('passes for a correct store when every wait takes almost half a TTL longer', async () => {
    expect(await failing(ttlStoreContract(slowMachine((now) => new MemoryTtlStore({ now }))))).toEqual([]);
  });

  const VALUE_IGNORING: ReadonlyArray<[string, Partial<TtlStoreAdapter>, string]> = [
    ['setIf ignores the expected value', { setIf: () => true }, 'setIf, when the store has it, writes only over a live value equal to the expected one'],
    ['deleteIf ignores the expected value', { deleteIf: () => true }, 'deleteIf, when the store has it, deletes only a live value equal to the expected one'],
  ];
  it.each(VALUE_IGNORING)('catches a store whose %s', async (_label, methods, expected) => {
    expect(await failing(ttlStoreContract({ create: (now) => ({ ...memoryTtlStore(now), ...methods }) }))).toContain(expected);
  });

  it('passes for MemoryTtlStore of @tupik/middleware, setIf and deleteIf included', async () => {
    expect(new MemoryTtlStore().setIf).toBeTypeOf('function');
    expect(await failing(ttlStoreContract({ create: (now) => new MemoryTtlStore({ now }) }))).toEqual([]);
  });

  it('atomicAdd: false leaves the concurrency case out', async () => {
    const [, racy] = faults[faults.length - 1] ?? [];
    if (racy === undefined) throw new Error('no fault');
    const cases = ttlStoreContract({ create: racy, atomicAdd: false });
    expect(cases.map((each) => each.name).some((name) => name.startsWith('add is atomic'))).toBe(false);
    expect(await failing(cases)).toEqual([]);
  });
});

describe('sessionStoreContract and rateLimitStoreContract', () => {
  afterEach(() => void vi.useRealTimers());

  /** `slowMachine` for the contracts that compare instants with `Date`: the store and the cases read the same faked one. */
  const slowDate = (): { elapse: (ms: number) => void; ttlMs: number } => {
    vi.useFakeTimers({ toFake: ['Date'] });
    return { elapse: (ms) => void vi.setSystemTime(Date.now() + ms + 499), ttlMs: 1000 };
  };

  it('pass for correct stores when every wait takes almost half a TTL longer', async () => {
    const slow = slowDate();
    expect(await failing(sessionStoreContract({ create: () => new MemorySessionStore(), ...slow }))).toEqual([]);
    expect(await failing(rateLimitStoreContract({ create: () => new MemoryStore(), ...slow }))).toEqual([]);
  });
});
