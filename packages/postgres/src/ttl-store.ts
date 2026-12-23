import type { StoreContext, TtlStore } from '@tupik/middleware';
import { parseJson, PgTable, tableName } from './table.js';
import type { PgStoreOptions } from './table.js';

export const DEFAULT_TTL_TABLE = 'tupik_kv';
const EXPIRES = `$3::float8 * interval '1 millisecond'`;

/**
 * `TtlStore` for `idempotency` and `webhookSignature`. Each method is one statement, so `add`, `setIf` and `deleteIf`
 * are atomic between any number of instances.
 */
export class PgTtlStore extends PgTable implements TtlStore {
  /** Migration SQL for the table. The store never runs it. */
  static schema(table = DEFAULT_TTL_TABLE): string {
    // `text`, not `jsonb`: jsonb refuses NUL and rewrites the text that `setIf` compares. No index on expires_at: every
    // write would have to update it, and only the purge would read it.
    return `CREATE TABLE IF NOT EXISTS ${tableName(table, 'PgTtlStore').sql} (key text PRIMARY KEY, expires_at timestamptz NOT NULL, value text NOT NULL);`;
  }

  constructor(options: PgStoreOptions) {
    super(options, DEFAULT_TTL_TABLE, 'PgTtlStore');
  }

  async get(key: string, context?: StoreContext): Promise<unknown> {
    const values: unknown[] = [key];
    const [row] = await this.rows(context, `SELECT value FROM ${this.table} WHERE key = $1 AND expires_at > ${this.nowSql(values)}`, values);
    return row === undefined ? undefined : parseJson(row['value']);
  }

  async add(key: string, value: unknown, ttlMs: number, context?: StoreContext): Promise<boolean> {
    const values: unknown[] = [key, JSON.stringify(value), ttlMs];
    const now = this.nowSql(values);
    // The conflict waits for a concurrent writer of the key and then sees its row, so an expired key has one winner.
    const rows = await this.rows(
      context,
      `INSERT INTO ${this.table} AS t (key, value, expires_at) VALUES ($1, $2, ${now} + ${EXPIRES}) ` +
        `ON CONFLICT (key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at WHERE t.expires_at <= ${now} RETURNING 1 AS ok`,
      values,
    );
    return rows.length > 0;
  }

  async set(key: string, value: unknown, ttlMs: number, context?: StoreContext): Promise<void> {
    const values: unknown[] = [key, JSON.stringify(value), ttlMs];
    await this.rows(
      context,
      `INSERT INTO ${this.table} (key, value, expires_at) VALUES ($1, $2, ${this.nowSql(values)} + ${EXPIRES}) ` +
        'ON CONFLICT (key) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at',
      values,
    );
  }

  async delete(key: string, context?: StoreContext): Promise<void> {
    await this.rows(context, `DELETE FROM ${this.table} WHERE key = $1`, [key]);
  }

  async setIf(key: string, expected: unknown, value: unknown, ttlMs: number, context?: StoreContext): Promise<boolean> {
    const values: unknown[] = [key, JSON.stringify(value), ttlMs, JSON.stringify(expected)];
    const now = this.nowSql(values);
    const rows = await this.rows(
      context,
      `UPDATE ${this.table} SET value = $2, expires_at = ${now} + ${EXPIRES} WHERE key = $1 AND value = $4 AND expires_at > ${now} RETURNING 1 AS ok`,
      values,
    );
    return rows.length > 0;
  }

  async deleteIf(key: string, expected: unknown, context?: StoreContext): Promise<boolean> {
    const values: unknown[] = [key, JSON.stringify(expected)];
    const rows = await this.rows(
      context,
      `DELETE FROM ${this.table} WHERE key = $1 AND value = $2 AND expires_at > ${this.nowSql(values)} RETURNING 1 AS ok`,
      values,
    );
    return rows.length > 0;
  }
}
