/**
 * Session stores. Keys are SHA-256 hashes of the session ids (the middleware
 * never hands a raw id to a store), so a leaked table cannot be replayed as
 * cookies. Each store keeps a user index for `deleteByUser`.
 */
import { checkTableName, kvTtlSeconds, purgeExpiredRows, listKvKeys, resolveBinding } from './bindings.js';
import type { BindingSource, D1DatabaseLike, KVNamespaceLike, PurgeOptions, StoreContext } from './bindings.js';
import type { Awaitable } from './headers.js';

export interface SessionRecord {
  /** Application data (JSON-serializable). */
  data: unknown;
  /** Owner, indexed for revocation of every session of a user. */
  userId?: string;
  /** Creation time (epoch ms). */
  createdAt: number;
  /** Sliding (idle) expiry, epoch ms. */
  expiresAt: number;
  /** Absolute expiry, epoch ms; sliding renewals never pass it. */
  absoluteExpiresAt: number;
  /**
   * Random value given by `create()` and kept by every update and rotation: the records of one sign-in share it,
   * whatever their key. Absent in records written before it existed. Not a credential.
   */
  lineage?: string;
}

export interface SessionStore {
  /** Live record, or `undefined` when absent or past `expiresAt`. */
  get(key: string, context?: StoreContext): Awaitable<SessionRecord | undefined>;
  /** Creates or replaces a record; it may be dropped after `record.expiresAt`. */
  set(key: string, record: SessionRecord, context?: StoreContext): Awaitable<void>;
  delete(key: string, context?: StoreContext): Awaitable<void>;
  /**
   * Optional. Ends the session that `record` was loaded from: deletes `key` and, when another request rotated that
   * session meanwhile, the record it moved to, which has the same `userId` and `lineage`. Without either of them in
   * `record` it is `delete(key)`. Find the moved record through the user index, never by a scan, and make it one
   * atomic step when the backend can. Without it the middleware calls `delete`, and a session that was rotated
   * meanwhile outlives a `destroy()`.
   */
  destroy?(key: string, record: SessionRecord, context?: StoreContext): Awaitable<void>;
  /** Deletes every session of `userId`; returns how many. */
  deleteByUser(userId: string, context?: StoreContext): Awaitable<number>;
  /**
   * Optional. Replaces the record of `key` only when that key holds a live
   * record, and reports whether it did. It never creates one, so a request that
   * loaded a session before a logout cannot bring it back with `update()`. Make
   * it atomic when the backend can (a conditional `UPDATE`, one lock). Without it
   * the middleware reads with `get` and then calls `set`: a best effort with a
   * short window between the two calls.
   */
  touch?(key: string, record: SessionRecord, context?: StoreContext): Awaitable<boolean>;
  /**
   * Optional. Sets `expiresAt` of the live record of `key` and nothing else, and
   * reports whether there was one. `get` returns the new `expiresAt` afterwards.
   * The sliding renewal uses it, so it cannot undo an `update()` that another
   * request made meanwhile. Make it atomic when the backend can. Without it the
   * middleware reads the record again and writes it back with the new expiry:
   * an `update()` that lands between those two calls is lost.
   */
  extend?(key: string, expiresAt: number, context?: StoreContext): Awaitable<boolean>;
  /**
   * Optional. Moves the live record of `key` to `newKey` as it is in the store,
   * in one atomic step, and returns it; `undefined` when `key` holds no live
   * record (nothing is written then). `rotate()` of a session uses it, so an
   * `update()` of another request either moves along or is refused. Leave it out
   * when the backend cannot do both in one step: the middleware then copies and
   * deletes, and a write that lands between those calls is lost.
   */
  rotate?(key: string, newKey: string, context?: StoreContext): Awaitable<SessionRecord | undefined>;
}

function isSessionRecord(value: unknown): value is SessionRecord {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    'data' in record &&
    typeof record['createdAt'] === 'number' &&
    typeof record['expiresAt'] === 'number' &&
    typeof record['absoluteExpiresAt'] === 'number' &&
    (record['userId'] === undefined || typeof record['userId'] === 'string') &&
    (record['lineage'] === undefined || typeof record['lineage'] === 'string')
  );
}

function parseRecord(text: string): SessionRecord | undefined {
  try {
    const parsed: unknown = JSON.parse(text);
    return isSessionRecord(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

export interface MemorySessionStoreOptions {
  /** Clock in epoch ms. Default `Date.now`. */
  now?: () => number;
}

/** Single-process store (tests, a Node/Bun instance). Records are copied in and out. */
export class MemorySessionStore implements SessionStore {
  readonly #records = new Map<string, SessionRecord>();
  readonly #byUser = new Map<string, Set<string>>();
  readonly #now: () => number;

  constructor(options: MemorySessionStoreOptions = {}) {
    this.#now = options.now ?? Date.now;
  }

  get(key: string): SessionRecord | undefined {
    const record = this.#records.get(key);
    if (record === undefined) return undefined;
    if (record.expiresAt > this.#now()) return structuredClone(record);
    this.delete(key);
    return undefined;
  }

  set(key: string, record: SessionRecord): void {
    this.delete(key);
    this.#records.set(key, structuredClone(record));
    if (record.userId !== undefined) {
      const keys = this.#byUser.get(record.userId) ?? new Set<string>();
      keys.add(key);
      this.#byUser.set(record.userId, keys);
    }
  }

  delete(key: string): void {
    const record = this.#records.get(key);
    if (record === undefined) return;
    this.#records.delete(key);
    if (record.userId !== undefined) this.#byUser.get(record.userId)?.delete(key);
  }

  destroy(key: string, record: SessionRecord): void {
    this.delete(key);
    if (record.userId === undefined || record.lineage === undefined) return;
    for (const other of this.#byUser.get(record.userId) ?? []) {
      if (this.#records.get(other)?.lineage === record.lineage) this.delete(other);
    }
  }

  touch(key: string, record: SessionRecord): boolean {
    if (this.get(key) === undefined) return false;
    this.set(key, record);
    return true;
  }

  extend(key: string, expiresAt: number): boolean {
    const record = this.#records.get(key);
    if (record === undefined || record.expiresAt <= this.#now()) return false;
    record.expiresAt = expiresAt;
    return true;
  }

  rotate(key: string, newKey: string): SessionRecord | undefined {
    const record = this.get(key);
    if (record === undefined) return undefined;
    this.delete(key);
    this.set(newKey, record);
    return record;
  }

  deleteByUser(userId: string): number {
    const keys = this.#byUser.get(userId);
    if (keys === undefined) return 0;
    this.#byUser.delete(userId);
    let count = 0;
    for (const key of keys) {
      if (this.#records.delete(key)) count += 1;
    }
    return count;
  }
}

export interface KVSessionStoreOptions {
  namespace: BindingSource<KVNamespaceLike>;
  /** Prefix of every key. Default `''`. */
  prefix?: string;
  /** Clock in epoch ms. Default `Date.now`. */
  now?: () => number;
}

/**
 * Workers KV store: records under `<prefix>s:<key>`, user index under
 * `<prefix>u:<userId>:<key>`. KV is eventually consistent: a revocation can
 * take up to ~60 s to reach every location. Prefer `D1SessionStore` when
 * revocation must be immediate.
 *
 * `touch` and `extend` cannot be atomic here: KV has no compare-and-set, so they
 * read and then write. A destroy or an `update()` that lands between those two
 * calls (or that another location has not yet seen) can be undone by the write.
 * The window is one KV round trip per write, not the whole request.
 *
 * `destroy` lists the sessions of the user and reads each one, to find the
 * record that a rotation moved; one that this location has not seen yet is missed.
 */
export class KVSessionStore implements SessionStore {
  readonly #namespace: BindingSource<KVNamespaceLike>;
  readonly #prefix: string;
  readonly #now: () => number;

  constructor(options: KVSessionStoreOptions) {
    this.#namespace = options.namespace;
    this.#prefix = options.prefix ?? '';
    this.#now = options.now ?? Date.now;
  }

  #kv(context: StoreContext | undefined): KVNamespaceLike {
    return resolveBinding(this.#namespace, context, 'KVSessionStore');
  }

  #userPrefix(userId: string): string {
    return this.#prefix + 'u:' + encodeURIComponent(userId) + ':';
  }

  async get(key: string, context?: StoreContext): Promise<SessionRecord | undefined> {
    const text = await this.#kv(context).get(this.#prefix + 's:' + key);
    const record = text === null ? undefined : parseRecord(text);
    return record !== undefined && record.expiresAt > this.#now() ? record : undefined;
  }

  async set(key: string, record: SessionRecord, context?: StoreContext): Promise<void> {
    const kv = this.#kv(context);
    const options = { expirationTtl: kvTtlSeconds(record.expiresAt - this.#now()) };
    await kv.put(this.#prefix + 's:' + key, JSON.stringify(record), options);
    if (record.userId !== undefined) await kv.put(this.#userPrefix(record.userId) + key, '', options);
  }

  async delete(key: string, context?: StoreContext): Promise<void> {
    const kv = this.#kv(context);
    const text = await kv.get(this.#prefix + 's:' + key);
    const userId = text === null ? undefined : parseRecord(text)?.userId;
    await kv.delete(this.#prefix + 's:' + key);
    if (userId !== undefined) await kv.delete(this.#userPrefix(userId) + key);
  }

  async destroy(key: string, record: SessionRecord, context?: StoreContext): Promise<void> {
    // First: a rotation that is still copying the record looks at the old key again, and undoes its copy.
    await this.delete(key, context);
    if (record.userId === undefined || record.lineage === undefined) return;
    const prefix = this.#userPrefix(record.userId);
    for (const name of await listKvKeys(this.#kv(context), prefix)) {
      const other = name.slice(prefix.length);
      if ((await this.get(other, context))?.lineage === record.lineage) await this.delete(other, context);
    }
  }

  async touch(key: string, record: SessionRecord, context?: StoreContext): Promise<boolean> {
    const text = await this.#kv(context).get(this.#prefix + 's:' + key);
    const current = text === null ? undefined : parseRecord(text);
    if (current === undefined || current.expiresAt <= this.#now()) return false;
    await this.set(key, record, context);
    return true;
  }

  async extend(key: string, expiresAt: number, context?: StoreContext): Promise<boolean> {
    const current = await this.get(key, context);
    if (current === undefined) return false;
    await this.set(key, { ...current, expiresAt }, context);
    return true;
  }

  async deleteByUser(userId: string, context?: StoreContext): Promise<number> {
    const kv = this.#kv(context);
    const prefix = this.#userPrefix(userId);
    const names = await listKvKeys(kv, prefix);
    for (const name of names) {
      await kv.delete(this.#prefix + 's:' + name.slice(prefix.length));
      await kv.delete(name);
    }
    return names.length;
  }
}

export interface D1SessionStoreOptions {
  database: BindingSource<D1DatabaseLike>;
  /** Table created with `D1SessionStore.schema(table)`. Default `tupik_sessions`. */
  table?: string;
  /** Clock in epoch ms. Default `Date.now`. */
  now?: () => number;
}

/**
 * D1 store with an index on `user_id`: revocation is one statement and immediate.
 * `touch`, `extend` and `rotate` are one conditional `UPDATE` each and `destroy` is one `DELETE`, so they are atomic.
 */
export class D1SessionStore implements SessionStore {
  readonly #database: BindingSource<D1DatabaseLike>;
  readonly #table: string;
  readonly #now: () => number;

  /** Migration SQL for the table and its indexes. */
  static schema(table = 'tupik_sessions'): string {
    checkTableName(table, 'D1SessionStore');
    return (
      `CREATE TABLE IF NOT EXISTS ${table} (key TEXT PRIMARY KEY, user_id TEXT, record TEXT NOT NULL, expires_at INTEGER NOT NULL);\n` +
      `CREATE INDEX IF NOT EXISTS ${table}_user_id ON ${table} (user_id);\n` +
      `CREATE INDEX IF NOT EXISTS ${table}_expires_at ON ${table} (expires_at);`
    );
  }

  constructor(options: D1SessionStoreOptions) {
    this.#database = options.database;
    this.#table = checkTableName(options.table ?? 'tupik_sessions', 'D1SessionStore');
    this.#now = options.now ?? Date.now;
  }

  #db(context: StoreContext | undefined): D1DatabaseLike {
    return resolveBinding(this.#database, context, 'D1SessionStore');
  }

  async get(key: string, context?: StoreContext): Promise<SessionRecord | undefined> {
    const row = await this.#db(context)
      .prepare(`SELECT record FROM ${this.#table} WHERE key = ?1 AND expires_at > ?2`)
      .bind(key, this.#now())
      .first<{ record: string }>();
    return row === null ? undefined : parseRecord(row.record);
  }

  async set(key: string, record: SessionRecord, context?: StoreContext): Promise<void> {
    await this.#db(context)
      .prepare(
        `INSERT INTO ${this.#table} (key, user_id, record, expires_at) VALUES (?1, ?2, ?3, ?4) ` +
          'ON CONFLICT(key) DO UPDATE SET user_id = excluded.user_id, record = excluded.record, expires_at = excluded.expires_at',
      )
      .bind(key, record.userId ?? null, JSON.stringify(record), record.expiresAt)
      .run();
  }

  async delete(key: string, context?: StoreContext): Promise<void> {
    await this.#db(context).prepare(`DELETE FROM ${this.#table} WHERE key = ?1`).bind(key).run();
  }

  async destroy(key: string, record: SessionRecord, context?: StoreContext): Promise<void> {
    if (record.userId === undefined || record.lineage === undefined) return this.delete(key, context);
    await this.#db(context)
      .prepare(`DELETE FROM ${this.#table} WHERE key = ?1 OR (user_id = ?2 AND json_extract(record, '$.lineage') = ?3)`)
      .bind(key, record.userId, record.lineage)
      .run();
  }

  async touch(key: string, record: SessionRecord, context?: StoreContext): Promise<boolean> {
    const result = await this.#db(context)
      .prepare(`UPDATE ${this.#table} SET user_id = ?2, record = ?3, expires_at = ?4 WHERE key = ?1 AND expires_at > ?5`)
      .bind(key, record.userId ?? null, JSON.stringify(record), record.expiresAt, this.#now())
      .run();
    return (result.meta?.changes ?? 0) > 0;
  }

  async extend(key: string, expiresAt: number, context?: StoreContext): Promise<boolean> {
    // The expiry is also inside the JSON record, which `get` returns: both move in the same statement.
    const result = await this.#db(context)
      .prepare(
        `UPDATE ${this.#table} SET record = json_set(record, '$.expiresAt', CAST(?2 AS INTEGER)), expires_at = ?2 ` +
          'WHERE key = ?1 AND expires_at > ?3',
      )
      .bind(key, expiresAt, this.#now())
      .run();
    return (result.meta?.changes ?? 0) > 0;
  }

  async rotate(key: string, newKey: string, context?: StoreContext): Promise<SessionRecord | undefined> {
    const row = await this.#db(context)
      .prepare(`UPDATE ${this.#table} SET key = ?2 WHERE key = ?1 AND expires_at > ?3 RETURNING record`)
      .bind(key, newKey, this.#now())
      .first<{ record: string }>();
    return row === null ? undefined : parseRecord(row.record);
  }

  async deleteByUser(userId: string, context?: StoreContext): Promise<number> {
    const result = await this.#db(context).prepare(`DELETE FROM ${this.#table} WHERE user_id = ?1`).bind(userId).run();
    return result.meta?.changes ?? 0;
  }

  /** Deletes expired rows in batches (run it from a cron trigger); returns how many. */
  async purgeExpired(context?: StoreContext, options: PurgeOptions = {}): Promise<number> {
    return purgeExpiredRows(this.#db(context), this.#table, this.#now(), options, 'D1SessionStore');
  }
}
