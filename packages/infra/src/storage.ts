/** Options for a single write. */
export interface StorageEntryOptions {
  /** Time to live in milliseconds (finite, >= 0). Omit for an entry that never expires. */
  ttlMs?: number;
}

/**
 * Asynchronous key/value store. The package has one implementation, in memory (`createMemoryStorage`); for another
 * backend, implement this interface. `keys` is optional and enables namespaced `clear()`. The middlewares of
 * `@tupik/middleware` do not use it: they have store interfaces of their own.
 */
export interface Storage {
  get<T = unknown>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T, options?: StorageEntryOptions): Promise<void>;
  delete(key: string): Promise<boolean>;
  clear(): Promise<void>;
  /** Live keys, optionally only those starting with `prefix`. */
  keys?(prefix?: string): Promise<string[]>;
}

export interface MemoryStorageOptions {
  /** Clock in milliseconds; injectable so TTL is testable without timers. Default `Date.now`. */
  now?: () => number;
}

interface MemoryEntry {
  value: unknown;
  /** Absolute expiry time, or `undefined` for no expiry. */
  expiresAt: number | undefined;
}

function expiryFor(options: StorageEntryOptions | undefined, now: () => number): number | undefined {
  const ttlMs = options?.ttlMs;
  if (ttlMs === undefined) return undefined;
  if (!Number.isFinite(ttlMs) || ttlMs < 0) {
    throw new RangeError(`ttlMs must be a finite number >= 0, received ${String(ttlMs)}`);
  }
  return now() + ttlMs;
}

/**
 * In-memory `Storage` backed by a `Map`. Values are stored by reference (not cloned).
 * Expired entries read as `undefined` and are dropped on access; writes also sweep them
 * (amortized O(1)), so keys that are never read again do not grow the map forever.
 */
export function createMemoryStorage(options: MemoryStorageOptions = {}): Storage {
  const now = options.now ?? Date.now;
  const entries = new Map<string, MemoryEntry>();
  let writesSinceSweep = 0;
  /** Writes before the next sweep: the size left by the last sweep, at least 16, so a sweep costs O(1) per write. */
  let sweepEvery = 16;

  /** Returns the live entry, deleting it first if it has expired. */
  function live(key: string): MemoryEntry | undefined {
    const entry = entries.get(key);
    if (entry === undefined) return undefined;
    if (entry.expiresAt !== undefined && now() >= entry.expiresAt) {
      entries.delete(key);
      return undefined;
    }
    return entry;
  }

  /** Drops every expired entry once enough writes happened since the last sweep. */
  function sweepAfterWrite(): void {
    writesSinceSweep += 1;
    if (writesSinceSweep < sweepEvery) return;
    writesSinceSweep = 0;
    for (const key of [...entries.keys()]) live(key);
    sweepEvery = Math.max(16, entries.size);
  }

  return {
    async get<T = unknown>(key: string): Promise<T | undefined> {
      // The caller chooses T; the store is untyped by design (same contract as Map<string, unknown>).
      return live(key)?.value as T | undefined;
    },
    async set<T>(key: string, value: T, entryOptions?: StorageEntryOptions): Promise<void> {
      entries.set(key, { value, expiresAt: expiryFor(entryOptions, now) });
      sweepAfterWrite();
    },
    async delete(key: string): Promise<boolean> {
      return live(key) !== undefined && entries.delete(key);
    },
    async clear(): Promise<void> {
      entries.clear();
    },
    async keys(prefix = ''): Promise<string[]> {
      const out: string[] = [];
      for (const key of [...entries.keys()]) {
        if (key.startsWith(prefix) && live(key) !== undefined) out.push(key);
      }
      return out;
    },
  };
}

/**
 * Scopes a storage under `prefix + ':'`. `clear()` deletes only the namespace's keys and
 * therefore needs a backend that implements `keys()`; otherwise it rejects with a TypeError
 * instead of silently clearing nothing (or everything).
 */
export function namespaced(storage: Storage, prefix: string): Storage {
  if (prefix === '') throw new TypeError('namespaced(): prefix must be a non-empty string');
  const head = prefix + ':';
  const scoped: Storage = {
    get: <T = unknown>(key: string) => storage.get<T>(head + key),
    set: <T>(key: string, value: T, options?: StorageEntryOptions) => storage.set(head + key, value, options),
    delete: (key: string) => storage.delete(head + key),
    async clear(): Promise<void> {
      if (storage.keys === undefined) {
        throw new TypeError('namespaced(): clear() requires a storage that implements keys()');
      }
      const keys = await storage.keys(head);
      await Promise.all(keys.map((key) => storage.delete(key)));
    },
  };
  const listKeys = storage.keys;
  if (listKeys !== undefined) {
    scoped.keys = async (subPrefix = '') => {
      const keys = await listKeys.call(storage, head + subPrefix);
      return keys.map((key) => key.slice(head.length));
    };
  }
  return scoped;
}
