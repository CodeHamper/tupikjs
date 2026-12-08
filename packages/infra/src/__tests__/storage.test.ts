import { describe, expect, it, vi } from 'vitest';
import { createMemoryStorage, namespaced, type Storage } from '../storage.js';

function clock(start = 1_000): { now: () => number; advance: (ms: number) => void } {
  let current = start;
  return {
    now: () => current,
    advance: (ms) => {
      current += ms;
    },
  };
}

describe('createMemoryStorage', () => {
  it('stores, reads, overwrites and deletes values', async () => {
    const storage = createMemoryStorage();
    expect(await storage.get('missing')).toBeUndefined();
    await storage.set('user', { id: 1 });
    expect(await storage.get<{ id: number }>('user')).toEqual({ id: 1 });
    await storage.set('user', { id: 2 });
    expect(await storage.get('user')).toEqual({ id: 2 });
    expect(await storage.delete('user')).toBe(true);
    expect(await storage.delete('user')).toBe(false);
    expect(await storage.get('user')).toBeUndefined();
  });

  it('keeps falsy values distinct from missing keys', async () => {
    const storage = createMemoryStorage();
    await storage.set('zero', 0);
    await storage.set('empty', '');
    await storage.set('null', null);
    expect(await storage.get('zero')).toBe(0);
    expect(await storage.get('empty')).toBe('');
    expect(await storage.get('null')).toBeNull();
  });

  it('clear() removes every entry', async () => {
    const storage = createMemoryStorage();
    await storage.set('a', 1);
    await storage.set('b', 2);
    await storage.clear();
    expect(await storage.get('a')).toBeUndefined();
    expect(await storage.keys?.()).toEqual([]);
  });

  it('keeps an entry readable until its ttl elapses (injected clock)', async () => {
    const time = clock();
    const storage = createMemoryStorage({ now: time.now });
    await storage.set('session', 'abc', { ttlMs: 100 });
    time.advance(99);
    expect(await storage.get('session')).toBe('abc');
  });

  it('reads an expired entry as undefined and drops it on access', async () => {
    const time = clock();
    const storage = createMemoryStorage({ now: time.now });
    await storage.set('session', 'abc', { ttlMs: 100 });
    time.advance(100);
    expect(await storage.get('session')).toBeUndefined();
    // Dropped: delete reports there was nothing left to remove.
    expect(await storage.delete('session')).toBe(false);
  });

  it('delete() of an expired entry reports false', async () => {
    const time = clock();
    const storage = createMemoryStorage({ now: time.now });
    await storage.set('k', 1, { ttlMs: 10 });
    time.advance(10);
    expect(await storage.delete('k')).toBe(false);
  });

  it('entries without ttl never expire', async () => {
    const time = clock();
    const storage = createMemoryStorage({ now: time.now });
    await storage.set('forever', true);
    time.advance(Number.MAX_SAFE_INTEGER / 2);
    expect(await storage.get('forever')).toBe(true);
  });

  it('overwriting an entry resets or removes its ttl', async () => {
    const time = clock();
    const storage = createMemoryStorage({ now: time.now });
    await storage.set('k', 1, { ttlMs: 10 });
    await storage.set('k', 2);
    time.advance(50);
    expect(await storage.get('k')).toBe(2);
  });

  it('ttlMs: 0 expires immediately', async () => {
    const storage = createMemoryStorage({ now: () => 5 });
    await storage.set('k', 1, { ttlMs: 0 });
    expect(await storage.get('k')).toBeUndefined();
  });

  it('rejects a negative or non-finite ttl', async () => {
    const storage = createMemoryStorage();
    await expect(storage.set('k', 1, { ttlMs: -1 })).rejects.toThrow(RangeError);
    await expect(storage.set('k', 1, { ttlMs: Number.NaN })).rejects.toThrow(RangeError);
    await expect(storage.set('k', 1, { ttlMs: Number.POSITIVE_INFINITY })).rejects.toThrow(RangeError);
    expect(await storage.get('k')).toBeUndefined();
  });

  it('keys() lists live keys, filters by prefix and drops expired entries', async () => {
    const time = clock();
    const storage = createMemoryStorage({ now: time.now });
    await storage.set('a:1', 1);
    await storage.set('a:2', 2, { ttlMs: 5 });
    await storage.set('b:1', 3);
    expect(await storage.keys?.()).toEqual(['a:1', 'a:2', 'b:1']);
    expect(await storage.keys?.('a:')).toEqual(['a:1', 'a:2']);
    time.advance(5);
    expect(await storage.keys?.('a:')).toEqual(['a:1']);
    expect(await storage.delete('a:2')).toBe(false);
  });

  it('uses Date.now when no clock is injected', async () => {
    const storage = createMemoryStorage();
    await storage.set('k', 1, { ttlMs: 60_000 });
    expect(await storage.get('k')).toBe(1);
  });
});

describe('namespaced', () => {
  it('prefixes keys with prefix + ":"', async () => {
    const root = createMemoryStorage();
    const users = namespaced(root, 'users');
    await users.set('1', 'ana');
    expect(await root.get('users:1')).toBe('ana');
    expect(await users.get('1')).toBe('ana');
    expect(await root.get('1')).toBeUndefined();
  });

  it('isolates namespaces from each other', async () => {
    const root = createMemoryStorage();
    const users = namespaced(root, 'users');
    const sessions = namespaced(root, 'sessions');
    await users.set('1', 'ana');
    await sessions.set('1', 'token');
    expect(await users.get('1')).toBe('ana');
    expect(await sessions.get('1')).toBe('token');
    expect(await users.delete('1')).toBe(true);
    expect(await sessions.get('1')).toBe('token');
  });

  it('clear() only clears its own namespace', async () => {
    const root = createMemoryStorage();
    const users = namespaced(root, 'users');
    const userSettings = namespaced(root, 'users-settings');
    await root.set('plain', 0);
    await users.set('1', 'ana');
    await users.set('2', 'bia');
    await userSettings.set('1', 'dark');
    await users.clear();
    expect(await users.get('1')).toBeUndefined();
    expect(await users.get('2')).toBeUndefined();
    expect(await userSettings.get('1')).toBe('dark');
    expect(await root.get('plain')).toBe(0);
  });

  it('forwards ttl options', async () => {
    let now = 0;
    const root = createMemoryStorage({ now: () => now });
    const cache = namespaced(root, 'cache');
    await cache.set('k', 'v', { ttlMs: 10 });
    now = 10;
    expect(await cache.get('k')).toBeUndefined();
  });

  it('keys() returns keys without the prefix and nests', async () => {
    const root = createMemoryStorage();
    const app = namespaced(root, 'app');
    const users = namespaced(app, 'users');
    await users.set('1', 'ana');
    await app.set('flag', true);
    expect(await root.keys?.()).toEqual(['app:users:1', 'app:flag']);
    expect(await app.keys?.()).toEqual(['users:1', 'flag']);
    expect(await users.keys?.()).toEqual(['1']);
    expect(await users.keys?.('9')).toEqual([]);
    await users.clear();
    expect(await app.get('flag')).toBe(true);
    expect(await app.keys?.()).toEqual(['flag']);
  });

  it('rejects an empty prefix', () => {
    expect(() => namespaced(createMemoryStorage(), '')).toThrow(TypeError);
  });

  it('clear() rejects when the backend cannot list keys', async () => {
    const backing = new Map<string, unknown>();
    const minimal: Storage = {
      // Test double: the caller picks T, like the real stores do.
      get: async <T>(key: string) => backing.get(key) as T | undefined,
      set: async (key, value) => {
        backing.set(key, value);
      },
      delete: async (key) => backing.delete(key),
      clear: async () => backing.clear(),
    };
    const scoped = namespaced(minimal, 'ns');
    await scoped.set('a', 1);
    expect(backing.get('ns:a')).toBe(1);
    await expect(scoped.clear()).rejects.toThrow(TypeError);
    expect(backing.get('ns:a')).toBe(1);
    expect(scoped.keys).toBeUndefined();
  });
});

describe('createMemoryStorage memory bound (security)', () => {
  it('drops expired entries that are never read again as new keys are written', async () => {
    const time = clock();
    const storage = createMemoryStorage({ now: time.now });
    await storage.set('old', 'x', { ttlMs: 10 });
    time.advance(20);
    const deleteSpy = vi.spyOn(Map.prototype, 'delete');
    try {
      for (let index = 0; index < 50; index += 1) await storage.set(`k${index}`, index, { ttlMs: 1_000 });
      expect(deleteSpy.mock.calls.some(([key]) => key === 'old')).toBe(true);
    } finally {
      deleteSpy.mockRestore();
    }
    expect(await storage.get('k49')).toBe(49);
  });
});
