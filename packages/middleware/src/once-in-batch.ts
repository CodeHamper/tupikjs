import { checkTableName } from './bindings.js';
import type { D1DatabaseLike, D1PreparedStatementLike } from './bindings.js';
import { checkNumber } from './numeric-options.js';

/** The subset of a D1 database binding that `onceInBatch` uses. */
export interface D1BatchDatabaseLike extends D1DatabaseLike {
  /** Runs the statements in order, in one transaction. */
  batch(statements: D1PreparedStatementLike[]): Promise<unknown>;
}

export interface OnceInBatchOptions<T> {
  /** Names the operation: the principal, the route and the key the client sent, for example. */
  key: string;
  /** What the operation is about (a hash of the request). The same key with another fingerprint is refused. */
  fingerprint: string;
  /** How long the result is kept, in ms. */
  ttlMs: number;
  /** What a repeat gets back (what JSON keeps of it). It is stored with the statements, so it is known before they run. */
  result: T;
  /** A table of `D1TtlStore`, which may be the one the store uses. Default `tupik_kv`. */
  table?: string;
  /** Clock in epoch ms. Default `Date.now`. */
  now?: () => number;
}

export interface OnceInBatchResult<T> {
  /** `true` when the statements of an earlier call were committed and `result` is the one it stored. */
  readonly replayed: boolean;
  readonly result: T;
}

/** The key was used before with another fingerprint. Nothing was written. */
export class IdempotencyKeyReusedError extends Error {
  override readonly name = 'IdempotencyKeyReusedError';
  readonly code = 'IDEMPOTENCY_KEY_REUSED';
  constructor() {
    super('The idempotency key was used with a different request');
  }
}

/** Keeps these rows apart from the entries that `D1TtlStore` writes to the same table. */
const PREFIX = 'once:';

function readEntry(value: string): { fingerprint: string; result?: unknown } | undefined {
  try {
    const entry = JSON.parse(value) as { fingerprint?: unknown; result?: unknown } | null;
    return typeof entry?.fingerprint === 'string' ? { fingerprint: entry.fingerprint, result: entry.result } : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Commits `statements` once per key: the key, the result and the statements are one D1 batch, so either all of them
 * are written or none. A repeat gets the stored result.
 *
 * A statement that changes no row is not an error and does not undo the batch: put the rules that must hold in
 * constraints (`UNIQUE`, `CHECK`). When this function throws, nothing was written, unless D1 failed to answer: call it
 * again with the same key to find out.
 */
export async function onceInBatch<T>(
  database: D1BatchDatabaseLike,
  options: OnceInBatchOptions<T>,
  statements: readonly D1PreparedStatementLike[],
): Promise<OnceInBatchResult<T>> {
  const { key, fingerprint, result } = options;
  if (typeof key !== 'string' || key === '') throw new TypeError('onceInBatch: key must be a non-empty string');
  if (typeof fingerprint !== 'string') throw new TypeError('onceInBatch: fingerprint must be a string');
  const ttlMs = checkNumber('onceInBatch', 'ttlMs', options.ttlMs, 1);
  const table = checkTableName(options.table ?? 'tupik_kv', 'onceInBatch');
  const now = options.now ?? Date.now;
  const rowKey = PREFIX + key;
  const at = now();
  try {
    await database.batch([
      database.prepare(`DELETE FROM ${table} WHERE key = ?1 AND expires_at <= ?2`).bind(rowKey, at),
      // No ON CONFLICT: a key that is taken fails the INSERT, and with it the whole batch.
      database.prepare(`INSERT INTO ${table} (key, value, expires_at) VALUES (?1, ?2, ?3)`).bind(rowKey, JSON.stringify({ fingerprint, result }), at + ttlMs),
      ...statements,
    ]);
    return { replayed: false, result };
  } catch (error) {
    // The entry says what happened, whatever the text of the error: with one, a batch with this key was committed.
    const row = await database.prepare(`SELECT value FROM ${table} WHERE key = ?1 AND expires_at > ?2`).bind(rowKey, at).first<{ value: string }>();
    const entry = row === null ? undefined : readEntry(row.value);
    if (entry === undefined) throw error;
    if (entry.fingerprint !== fingerprint) throw new IdempotencyKeyReusedError();
    // Stored by an earlier call for the same operation, so it has the type of its result.
    return { replayed: true, result: entry.result as T };
  }
}
