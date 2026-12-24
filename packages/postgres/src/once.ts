import type { PgQueryable } from './client.js';
import { parseJson, tableName } from './table.js';
import { DEFAULT_TTL_TABLE } from './ttl-store.js';

export interface PgOnceOptions {
  /** Names the operation: the principal, the route and the key the client sent, for example. */
  key: string;
  /** What the operation is about (a hash of the request). The same key with another fingerprint is refused. */
  fingerprint: string;
  /** How long the result is kept after the operation, in ms. */
  ttlMs: number;
  /** A table of `PgTtlStore`, which may be the one the store uses. Default `tupik_kv`. */
  table?: string;
}

export interface PgOnceResult<T> {
  /** `true` when an earlier call did the work and `result` is the one it stored. */
  readonly replayed: boolean;
  readonly result: T;
}

/** The key was used before with another fingerprint. Nothing ran. */
export class IdempotencyKeyReusedError extends Error {
  override readonly name = 'IdempotencyKeyReusedError';
  readonly code = 'IDEMPOTENCY_KEY_REUSED';
  constructor() {
    super('The idempotency key was used with a different request');
  }
}

/** Keeps these rows apart from the entries that `PgTtlStore` writes to the same table. */
const PREFIX = 'once:';
const NO_ACTIVE_TRANSACTION = '25P01';

/** `pg`, PGlite and postgres.js put the SQLSTATE in `code`, Bun in `errno`. */
function outsideTransaction(error: unknown): boolean {
  const { code, errno } = (error ?? {}) as { code?: unknown; errno?: unknown };
  return code === NO_ACTIVE_TRANSACTION || errno === NO_ACTIVE_TRANSACTION;
}

/**
 * Runs `work` once per key, in the transaction of the caller: the key, the result and what `work` writes through `tx`
 * are committed together or not at all. A repeat gets the stored result (what JSON keeps of it).
 *
 * `tx` is one connection inside `BEGIN`. When this function throws, roll back: the key is free again. A concurrent call
 * with the same key waits until the first transaction ends, so set a `lock_timeout`. Do not call an external service
 * in `work`: a rollback does not undo the call.
 */
export async function onceInTransaction<T>(tx: PgQueryable, options: PgOnceOptions, work: () => Promise<T>): Promise<PgOnceResult<T>> {
  const { key, fingerprint, ttlMs } = options;
  if (typeof key !== 'string' || key === '') throw new TypeError('onceInTransaction: key must be a non-empty string');
  if (typeof fingerprint !== 'string') throw new TypeError('onceInTransaction: fingerprint must be a string');
  if (!Number.isFinite(ttlMs) || ttlMs <= 0) throw new RangeError('onceInTransaction: ttlMs must be a finite number > 0');
  const table = tableName(options.table ?? DEFAULT_TTL_TABLE, 'onceInTransaction').sql;
  const rowKey = PREFIX + key;

  // The lock is the one the INSERT below takes anyway. Asking for it first fails outside a transaction, before anything
  // is written: there, each statement would commit on its own.
  try {
    await tx.query(`LOCK TABLE ${table} IN ROW EXCLUSIVE MODE`);
  } catch (error) {
    if (!outsideTransaction(error)) throw error;
    throw new Error('onceInTransaction: tx must be one connection inside a transaction (BEGIN), not a pool', { cause: error });
  }

  // The conflict waits for the transaction that holds the key. The row is written as expired: if the caller commits
  // although `work` threw, the key is still free. `clock_timestamp()`, because `now()` is when the transaction began.
  const claimed = await tx.query(
    `INSERT INTO ${table} AS t (key, value, expires_at) VALUES ($1, $2, '-infinity') ` +
      'ON CONFLICT (key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at WHERE t.expires_at <= clock_timestamp() RETURNING 1 AS ok',
    [rowKey, JSON.stringify({ fingerprint })],
  );
  if (claimed.rows.length === 0) {
    // A refused upsert still locks the row, so it cannot go away before this read.
    const { rows } = await tx.query(`SELECT value FROM ${table} WHERE key = $1`, [rowKey]);
    const entry = parseJson((rows[0] as { value?: unknown } | undefined)?.value) as { fingerprint?: unknown; result?: unknown } | null | undefined;
    if (typeof entry?.fingerprint !== 'string') throw new Error('onceInTransaction: the stored entry of this key is not readable');
    if (entry.fingerprint !== fingerprint) throw new IdempotencyKeyReusedError();
    // Stored by an earlier call for the same operation, so it has the type of its result.
    return { replayed: true, result: entry.result as T };
  }

  const result = await work();
  const stored = await tx.query(
    `UPDATE ${table} SET value = $2, expires_at = clock_timestamp() + $3::float8 * interval '1 millisecond' WHERE key = $1 RETURNING 1 AS ok`,
    [rowKey, JSON.stringify({ fingerprint, result }), ttlMs],
  );
  if (stored.rows.length === 0) throw new Error('onceInTransaction: the entry of this key disappeared while the work ran; roll back');
  return { replayed: false, result };
}
