/**
 * Key/value store with TTL used by `webhookSignature` (delivery dedup) and
 * `idempotency` (stored responses). Values must be JSON-serializable.
 */
import { checkTableName, kvTtlSeconds, purgeExpiredRows, resolveBinding } from './bindings.js';
import type { BindingSource, D1DatabaseLike, KVNamespaceLike, PurgeOptions, StoreContext } from './bindings.js';
import type { Awaitable } from './headers.js';

export interface TtlStore {
  /** Live value, or `undefined` when absent or expired. */
  get(key: string, context?: StoreContext): Awaitable<unknown>;
  /**
   * Stores `value` only when `key` is absent or expired and reports whether it
   * did. Atomic in `MemoryTtlStore` and `D1TtlStore`; `KVTtlStore` reads then
   * writes (KV has no compare-and-set), so two racing requests may both win.
   */
  add(key: string, value: unknown, ttlMs: number, context?: StoreContext): Awaitable<boolean>;
  set(key: string, value: unknown, ttlMs: number, context?: StoreContext): Awaitable<void>;
  delete(key: string, context?: StoreContext): Awaitable<void>;
  /**
   * Optional: `set`, but only while `key` holds a live value equal to `expected` (compared as JSON). One atomic
   * step; answers whether it wrote. With `deleteIf` it lets an attempt that outlived its entry finish without
   * touching the entry of the attempt that took over. Without them the middleware reads, compares and then writes.
   */
  setIf?(key: string, expected: unknown, value: unknown, ttlMs: number, context?: StoreContext): Awaitable<boolean>;
  /** Optional: `delete`, under the same condition as `setIf`. Answers whether it deleted. */
  deleteIf?(key: string, expected: unknown, context?: StoreContext): Awaitable<boolean>;
}

export interface MemoryTtlStoreOptions {
  /** Clock in epoch ms. Default `Date.now`. */
  now?: () => number;
  /** Maximum live keys; the oldest is evicted first. Default 10 000. */
  maxEntries?: number;
}

/** Single-process store (tests, Node/Bun with one instance). */
export class MemoryTtlStore implements TtlStore {
  readonly #entries = new Map<string, { value: unknown; expiresAt: number }>();
  readonly #now: () => number;
  readonly #maxEntries: number;

  constructor(options: MemoryTtlStoreOptions = {}) {
    this.#now = options.now ?? Date.now;
    this.#maxEntries = options.maxEntries ?? 10_000;
    if (!Number.isInteger(this.#maxEntries) || this.#maxEntries < 1) throw new RangeError('MemoryTtlStore: maxEntries must be an integer >= 1');
  }

  get(key: string): unknown {
    const entry = this.#entries.get(key);
    if (entry === undefined) return undefined;
    if (entry.expiresAt > this.#now()) return entry.value;
    this.#entries.delete(key);
    return undefined;
  }

  add(key: string, value: unknown, ttlMs: number): boolean {
    if (this.get(key) !== undefined) return false;
    this.set(key, value, ttlMs);
    return true;
  }

  set(key: string, value: unknown, ttlMs: number): void {
    this.#entries.delete(key);
    while (this.#entries.size >= this.#maxEntries) {
      const oldest = this.#entries.keys().next().value;
      if (oldest === undefined) break;
      this.#entries.delete(oldest);
    }
    this.#entries.set(key, { value, expiresAt: this.#now() + ttlMs });
  }

  delete(key: string): void {
    this.#entries.delete(key);
  }

  setIf(key: string, expected: unknown, value: unknown, ttlMs: number): boolean {
    if (!this.#holds(key, expected)) return false;
    this.set(key, value, ttlMs);
    return true;
  }

  deleteIf(key: string, expected: unknown): boolean {
    return this.#holds(key, expected) && this.#entries.delete(key);
  }

  #holds(key: string, expected: unknown): boolean {
    const current = this.get(key);
    return current !== undefined && JSON.stringify(current) === JSON.stringify(expected);
  }
}

export interface KVTtlStoreOptions {
  namespace: BindingSource<KVNamespaceLike>;
  /** Prefix of every key. Default `''`. */
  prefix?: string;
  /** Clock in epoch ms. Default `Date.now`. */
  now?: () => number;
}

interface KvEnvelope {
  v: unknown;
  e: number;
}

function isEnvelope(value: unknown): value is KvEnvelope {
  return typeof value === 'object' && value !== null && 'v' in value && typeof (value as { e?: unknown }).e === 'number';
}

/**
 * Workers KV store. KV keeps entries at least 60 s and is eventually
 * consistent across locations; the exact expiry is checked on read. It has no
 * `setIf`/`deleteIf`: KV cannot compare and write in one step.
 */
export class KVTtlStore implements TtlStore {
  readonly #namespace: BindingSource<KVNamespaceLike>;
  readonly #prefix: string;
  readonly #now: () => number;

  constructor(options: KVTtlStoreOptions) {
    this.#namespace = options.namespace;
    this.#prefix = options.prefix ?? '';
    this.#now = options.now ?? Date.now;
  }

  async get(key: string, context?: StoreContext): Promise<unknown> {
    const text = await resolveBinding(this.#namespace, context, 'KVTtlStore').get(this.#prefix + key);
    if (text === null) return undefined;
    try {
      const parsed: unknown = JSON.parse(text);
      return isEnvelope(parsed) && parsed.e > this.#now() ? parsed.v : undefined;
    } catch {
      return undefined;
    }
  }

  async add(key: string, value: unknown, ttlMs: number, context?: StoreContext): Promise<boolean> {
    if ((await this.get(key, context)) !== undefined) return false;
    await this.set(key, value, ttlMs, context);
    return true;
  }

  async set(key: string, value: unknown, ttlMs: number, context?: StoreContext): Promise<void> {
    const envelope: KvEnvelope = { v: value, e: this.#now() + ttlMs };
    await resolveBinding(this.#namespace, context, 'KVTtlStore').put(this.#prefix + key, JSON.stringify(envelope), {
      expirationTtl: kvTtlSeconds(ttlMs),
    });
  }

  async delete(key: string, context?: StoreContext): Promise<void> {
    await resolveBinding(this.#namespace, context, 'KVTtlStore').delete(this.#prefix + key);
  }
}

export interface D1TtlStoreOptions {
  database: BindingSource<D1DatabaseLike>;
  /** Table created with `D1TtlStore.schema(table)`. Default `tupik_kv`. */
  table?: string;
  /** Clock in epoch ms. Default `Date.now`. */
  now?: () => number;
}

export interface D1TtlSchemaOptions {
  /**
   * A table that costs half the writes: 3 rows written per idempotent request (claim, response, purge) instead of 6.
   * For small values only (a few kilobytes): the rows live in the key index, so with larger ones reads and writes
   * take several times longer than in the default table. There is no index on `expires_at`: `purgeExpired` reads the
   * whole table. The store works the same on both. `CREATE TABLE IF NOT EXISTS` does not change a table that exists.
   * Default `false`.
   */
  compact?: boolean;
}

/** D1 store; `add`, `setIf` and `deleteIf` are one conditional statement each, so they are atomic. */
export class D1TtlStore implements TtlStore {
  readonly #database: BindingSource<D1DatabaseLike>;
  readonly #table: string;
  readonly #now: () => number;

  /** Migration SQL for the table. */
  static schema(table = 'tupik_kv', options: D1TtlSchemaOptions = {}): string {
    checkTableName(table, 'D1TtlStore');
    if (options.compact === true) {
      return `CREATE TABLE IF NOT EXISTS ${table} (key TEXT PRIMARY KEY NOT NULL, expires_at INTEGER NOT NULL, value TEXT NOT NULL) WITHOUT ROWID;`;
    }
    return (
      `CREATE TABLE IF NOT EXISTS ${table} (key TEXT PRIMARY KEY, value TEXT NOT NULL, expires_at INTEGER NOT NULL);\n` +
      `CREATE INDEX IF NOT EXISTS ${table}_expires_at ON ${table} (expires_at);`
    );
  }

  constructor(options: D1TtlStoreOptions) {
    this.#database = options.database;
    this.#table = checkTableName(options.table ?? 'tupik_kv', 'D1TtlStore');
    this.#now = options.now ?? Date.now;
  }

  #db(context: StoreContext | undefined): D1DatabaseLike {
    return resolveBinding(this.#database, context, 'D1TtlStore');
  }

  async get(key: string, context?: StoreContext): Promise<unknown> {
    const row = await this.#db(context)
      .prepare(`SELECT value FROM ${this.#table} WHERE key = ?1 AND expires_at > ?2`)
      .bind(key, this.#now())
      .first<{ value: string }>();
    if (row === null) return undefined;
    try {
      return JSON.parse(row.value);
    } catch {
      return undefined;
    }
  }

  async add(key: string, value: unknown, ttlMs: number, context?: StoreContext): Promise<boolean> {
    const now = this.#now();
    const result = await this.#db(context)
      .prepare(
        `INSERT INTO ${this.#table} (key, value, expires_at) VALUES (?1, ?2, ?3) ` +
          `ON CONFLICT(key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at WHERE ${this.#table}.expires_at <= ?4`,
      )
      .bind(key, JSON.stringify(value), now + ttlMs, now)
      .run();
    return (result.meta?.changes ?? 0) > 0;
  }

  async set(key: string, value: unknown, ttlMs: number, context?: StoreContext): Promise<void> {
    await this.#db(context)
      .prepare(
        `INSERT INTO ${this.#table} (key, value, expires_at) VALUES (?1, ?2, ?3) ` +
          'ON CONFLICT(key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at',
      )
      .bind(key, JSON.stringify(value), this.#now() + ttlMs)
      .run();
  }

  async delete(key: string, context?: StoreContext): Promise<void> {
    await this.#db(context).prepare(`DELETE FROM ${this.#table} WHERE key = ?1`).bind(key).run();
  }

  async setIf(key: string, expected: unknown, value: unknown, ttlMs: number, context?: StoreContext): Promise<boolean> {
    const now = this.#now();
    const result = await this.#db(context)
      .prepare(`UPDATE ${this.#table} SET value = ?2, expires_at = ?3 WHERE key = ?1 AND value = ?4 AND expires_at > ?5`)
      .bind(key, JSON.stringify(value), now + ttlMs, JSON.stringify(expected), now)
      .run();
    return (result.meta?.changes ?? 0) > 0;
  }

  async deleteIf(key: string, expected: unknown, context?: StoreContext): Promise<boolean> {
    const result = await this.#db(context)
      .prepare(`DELETE FROM ${this.#table} WHERE key = ?1 AND value = ?2 AND expires_at > ?3`)
      .bind(key, JSON.stringify(expected), this.#now())
      .run();
    return (result.meta?.changes ?? 0) > 0;
  }

  /** Deletes expired rows in batches (run it from a cron trigger); returns how many. */
  async purgeExpired(context?: StoreContext, options: PurgeOptions = {}): Promise<number> {
    return purgeExpiredRows(this.#db(context), this.#table, this.#now(), options, 'D1TtlStore');
  }
}
