import type { RateLimitEntry, RateLimitStore, StoreContext } from '@tupik/middleware';
import { epochMs, PgTable, tableName } from './table.js';
import type { PgStoreOptions } from './table.js';

const DEFAULT_TABLE = 'tupik_rate_limits';

function toEntry(row: Record<string, unknown>): RateLimitEntry {
  return { count: Number(row['count']), resetAt: Math.round(Number(row['reset_ms'])) };
}

/**
 * `RateLimitStore` for `rateLimit`: exact fixed-window counters shared by every instance, at the cost of one write to
 * the database per counted request.
 */
export class PgRateLimitStore extends PgTable implements RateLimitStore {
  /**
   * Migration SQL for the table. The store never runs it. The table is `UNLOGGED`: much faster on a busy key, emptied
   * after a crash of the server and absent from replicas, which a counter can afford.
   */
  static schema(table = DEFAULT_TABLE): string {
    // Half of each page stays free, so that the updates of a counter stay in its page and need no index write.
    return (
      `CREATE UNLOGGED TABLE IF NOT EXISTS ${tableName(table, 'PgRateLimitStore').sql} ` +
      '(key text PRIMARY KEY, count integer NOT NULL, expires_at timestamptz NOT NULL) WITH (fillfactor = 50);'
    );
  }

  /** Only with an injected clock. Otherwise `ratelimit-reset` compares the end of the window with the local clock. */
  readonly now?: () => number;

  constructor(options: PgStoreOptions) {
    super(options, DEFAULT_TABLE, 'PgRateLimitStore');
    if (options.now !== undefined) this.now = options.now;
  }

  async get(key: string, context?: StoreContext): Promise<RateLimitEntry | undefined> {
    const values: unknown[] = [key];
    const [row] = await this.rows(
      context,
      `SELECT count, ${epochMs('expires_at')} AS reset_ms FROM ${this.table} WHERE key = $1 AND expires_at > ${this.nowSql(values)}`,
      values,
    );
    return row === undefined ? undefined : toEntry(row);
  }

  async increment(key: string, windowMs: number, context?: StoreContext): Promise<RateLimitEntry> {
    const values: unknown[] = [key, windowMs];
    const now = this.nowSql(values);
    const [row] = await this.rows(
      context,
      `INSERT INTO ${this.table} AS t (key, count, expires_at) VALUES ($1, 1, ${now} + $2::float8 * interval '1 millisecond') ` +
        `ON CONFLICT (key) DO UPDATE SET count = CASE WHEN t.expires_at <= ${now} THEN 1 ELSE t.count + 1 END, ` +
        `expires_at = CASE WHEN t.expires_at <= ${now} THEN excluded.expires_at ELSE t.expires_at END ` +
        `RETURNING t.count, ${epochMs('t.expires_at')} AS reset_ms`,
      values,
    );
    if (row === undefined) throw new Error('PgRateLimitStore: the database returned no counter');
    return toEntry(row);
  }
}
