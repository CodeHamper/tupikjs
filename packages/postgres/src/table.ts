import type { StoreContext } from '@tupik/middleware';
import { resolveClient } from './client.js';
import type { PgQueryable, PgSource } from './client.js';

export interface PgStoreOptions {
  /** The client, or a function that gives it for a request. The store never opens or closes connections. */
  client: PgSource;
  /** Table created with `schema(table)`, optionally with its schema (`app.tupik_kv`). */
  table?: string;
  /** Clock in epoch ms, for tests. Default: the clock of the database, the same one for every instance. */
  now?: () => number;
}

export interface PgPurgeOptions {
  /** Most rows one statement deletes. Default 1000. */
  batch?: number;
}

/** Room for the suffix of an index name inside the 63 bytes of an identifier. */
const TABLE = /^(?:[a-z_][a-z0-9_]{0,62}\.)?[a-z_][a-z0-9_]{0,53}$/;

export interface TableName {
  /** Quoted, ready for a statement. */
  readonly sql: string;
  /** Without its schema, for the names of its indexes. */
  readonly base: string;
}

export function tableName(table: string, label: string): TableName {
  if (typeof table !== 'string' || !TABLE.test(table)) {
    throw new TypeError(`${label}: table must be a lower-case SQL identifier of at most 54 characters, optionally after a schema name`);
  }
  const parts = table.split('.');
  // Quoted because a plain identifier can still be a reserved word (`user`).
  return { sql: parts.map((part) => `"${part}"`).join('.'), base: parts.at(-1) ?? table };
}

/** What the three stores share: the table, the clock, and the purge. */
export abstract class PgTable {
  protected readonly table: string;
  readonly #client: PgSource;
  readonly #now: (() => number) | undefined;
  readonly #label: string;

  constructor(options: PgStoreOptions, table: string, label: string) {
    if (options?.client === undefined || options.client === null) throw new TypeError(`${label}: client is required`);
    this.#client = options.client;
    this.#now = options.now;
    this.#label = label;
    this.table = tableName(options.table ?? table, label).sql;
  }

  /**
   * SQL of the current time. An injected clock takes one more parameter, appended to `values`. `now()` is written out
   * in every read on purpose: a query cache in front of the database (Hyperdrive) does not keep such a query, so a
   * revoked session is not served from it.
   */
  protected nowSql(values: unknown[]): string {
    if (this.#now === undefined) return 'now()';
    return `COALESCE(to_timestamp($${values.push(this.#now())}::float8 / 1000), now())`;
  }

  /** One statement, which is also one transaction unless the client is inside one. Errors go up as the driver throws them. */
  protected async rows(context: StoreContext | undefined, text: string, values: unknown[]): Promise<Record<string, unknown>[]> {
    const client: PgQueryable = resolveClient(this.#client, context, this.#label);
    // Rows are objects by column name in every supported driver.
    return (await client.query(text, values)).rows as Record<string, unknown>[];
  }

  /**
   * Deletes expired rows in batches and returns how many. Run it on a schedule: reads never return an expired row, so
   * this only frees space. Several instances may run it at once; each skips the rows another one is deleting.
   */
  async purgeExpired(context?: StoreContext, options: PgPurgeOptions = {}): Promise<number> {
    const batch = options.batch ?? 1000;
    if (!Number.isSafeInteger(batch) || batch < 1) throw new RangeError(`${this.#label}: batch must be an integer >= 1`);
    let total = 0;
    for (;;) {
      const values: unknown[] = [batch];
      const [row] = await this.rows(
        context,
        `WITH expired AS (SELECT key FROM ${this.table} WHERE expires_at <= ${this.nowSql(values)} LIMIT $1::int FOR UPDATE SKIP LOCKED), ` +
          `deleted AS (DELETE FROM ${this.table} AS t USING expired WHERE t.key = expired.key RETURNING 1) ` +
          'SELECT count(*)::int AS count FROM deleted',
        values,
      );
      const deleted = Number(row?.['count'] ?? 0);
      total += deleted;
      if (deleted < batch) return total;
    }
  }
}

/** Epoch ms of a `timestamptz` column, as a number in every driver. */
export function epochMs(column: string): string {
  return `(extract(epoch FROM ${column}) * 1000)::float8`;
}

export function parseJson(text: unknown): unknown {
  try {
    return JSON.parse(String(text));
  } catch {
    return undefined;
  }
}
