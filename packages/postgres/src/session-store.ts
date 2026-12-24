import type { SessionRecord, SessionStore, StoreContext } from '@tupik/middleware';
import { epochMs, parseJson, PgTable, tableName } from './table.js';
import type { PgStoreOptions } from './table.js';

const DEFAULT_TABLE = 'tupik_sessions';
/** `expiresAt` is an instant of the application, not a duration: it goes to the column as it is. */
const EXPIRES_AT = 'to_timestamp($4::float8 / 1000)';

function toRecord(row: Record<string, unknown>): SessionRecord | undefined {
  const record = parseJson(row['record']) as Partial<SessionRecord> | null | undefined;
  if (typeof record !== 'object' || record === null) return undefined;
  if (typeof record.createdAt !== 'number' || typeof record.absoluteExpiresAt !== 'number' || !('data' in record)) return undefined;
  // `extend` moves only the column, so the expiry of the record is the one of the column.
  return { ...(record as SessionRecord), expiresAt: Math.round(Number(row['expires_ms'])) };
}

/**
 * `SessionStore` for `session`, with an index on the user. Revocation is one statement and immediate. `touch`,
 * `extend` and `rotate` are one conditional `UPDATE` each: they never bring back a session that another request
 * destroyed, and only `touch` changes the data. `destroy` is one `DELETE`, which waits for a rotation of the same row and
 * then deletes the moved one.
 */
export class PgSessionStore extends PgTable implements SessionStore {
  /** Migration SQL for the table and its index. The store never runs it. */
  static schema(table = DEFAULT_TABLE): string {
    const { sql, base } = tableName(table, 'PgSessionStore');
    return (
      `CREATE TABLE IF NOT EXISTS ${sql} (key text PRIMARY KEY, user_id text, expires_at timestamptz NOT NULL, record text NOT NULL);\n` +
      `CREATE INDEX IF NOT EXISTS "${base}_user_id" ON ${sql} (user_id) WHERE user_id IS NOT NULL;`
    );
  }

  constructor(options: PgStoreOptions) {
    super(options, DEFAULT_TABLE, 'PgSessionStore');
  }

  async get(key: string, context?: StoreContext): Promise<SessionRecord | undefined> {
    const values: unknown[] = [key];
    const [row] = await this.rows(
      context,
      `SELECT record, ${epochMs('expires_at')} AS expires_ms FROM ${this.table} WHERE key = $1 AND expires_at > ${this.nowSql(values)}`,
      values,
    );
    return row === undefined ? undefined : toRecord(row);
  }

  async set(key: string, record: SessionRecord, context?: StoreContext): Promise<void> {
    await this.rows(
      context,
      `INSERT INTO ${this.table} (key, user_id, record, expires_at) VALUES ($1, $2, $3, ${EXPIRES_AT}) ` +
        'ON CONFLICT (key) DO UPDATE SET user_id = excluded.user_id, record = excluded.record, expires_at = excluded.expires_at',
      [key, record.userId ?? null, JSON.stringify(record), record.expiresAt],
    );
  }

  async delete(key: string, context?: StoreContext): Promise<void> {
    await this.rows(context, `DELETE FROM ${this.table} WHERE key = $1`, [key]);
  }

  async destroy(key: string, record: SessionRecord, context?: StoreContext): Promise<void> {
    if (record.userId === undefined || record.lineage === undefined) return this.delete(key, context);
    // As text: PostgreSQL refuses to read a field of a JSON document that has a NUL in any of its strings. Data cannot
    // fake the match, because the quotes inside a JSON string are escaped and the value is random.
    await this.rows(context, `DELETE FROM ${this.table} WHERE key = $1 OR (user_id = $2 AND strpos(record, $3) > 0)`, [
      key,
      record.userId,
      `"lineage":${JSON.stringify(record.lineage)}`,
    ]);
  }

  async deleteByUser(userId: string, context?: StoreContext): Promise<number> {
    return (await this.rows(context, `DELETE FROM ${this.table} WHERE user_id = $1 RETURNING 1 AS ok`, [userId])).length;
  }

  async touch(key: string, record: SessionRecord, context?: StoreContext): Promise<boolean> {
    const values: unknown[] = [key, record.userId ?? null, JSON.stringify(record), record.expiresAt];
    const rows = await this.rows(
      context,
      `UPDATE ${this.table} SET user_id = $2, record = $3, expires_at = ${EXPIRES_AT} WHERE key = $1 AND expires_at > ${this.nowSql(values)} RETURNING 1 AS ok`,
      values,
    );
    return rows.length > 0;
  }

  async extend(key: string, expiresAt: number, context?: StoreContext): Promise<boolean> {
    const values: unknown[] = [key, expiresAt];
    const rows = await this.rows(
      context,
      `UPDATE ${this.table} SET expires_at = to_timestamp($2::float8 / 1000) WHERE key = $1 AND expires_at > ${this.nowSql(values)} RETURNING 1 AS ok`,
      values,
    );
    return rows.length > 0;
  }

  async rotate(key: string, newKey: string, context?: StoreContext): Promise<SessionRecord | undefined> {
    const values: unknown[] = [key, newKey];
    const [row] = await this.rows(
      context,
      `UPDATE ${this.table} SET key = $2 WHERE key = $1 AND expires_at > ${this.nowSql(values)} RETURNING record, ${epochMs('expires_at')} AS expires_ms`,
      values,
    );
    return row === undefined ? undefined : toRecord(row);
  }
}
