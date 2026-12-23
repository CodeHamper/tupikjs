import type { D1DatabaseLike, D1PreparedStatementLike, KVNamespaceLike } from '../index.js';

/** In-memory Workers KV fake with expirationTtl on a controllable clock and paginated list. */
export class FakeKV implements KVNamespaceLike {
  readonly data = new Map<string, { value: string; expiresAt: number | undefined }>();
  readonly ttls: number[] = [];
  constructor(readonly clock: { now: number } = { now: 0 }, readonly pageSize = 2) {}

  async get(key: string): Promise<string | null> {
    const entry = this.data.get(key);
    if (entry === undefined || (entry.expiresAt !== undefined && entry.expiresAt <= this.clock.now)) return null;
    return entry.value;
  }
  async put(key: string, value: string, options: { expirationTtl?: number } = {}): Promise<void> {
    if (options.expirationTtl !== undefined) {
      if (options.expirationTtl < 60) throw new Error('KV: expirationTtl must be at least 60');
      this.ttls.push(options.expirationTtl);
    }
    const expiresAt = options.expirationTtl === undefined ? undefined : this.clock.now + options.expirationTtl * 1000;
    this.data.set(key, { value, expiresAt });
  }
  async delete(key: string): Promise<void> {
    this.data.delete(key);
  }
  async list(options: { prefix?: string; cursor?: string } = {}) {
    const names = [...this.data.keys()].filter((key) => key.startsWith(options.prefix ?? '')).sort();
    const start = options.cursor === undefined ? 0 : Number(options.cursor);
    const page = names.slice(start, start + this.pageSize).map((name) => ({ name }));
    const next = start + this.pageSize;
    return next >= names.length ? { keys: page, list_complete: true } : { keys: page, list_complete: false, cursor: String(next) };
  }
}

type Row = Record<string, unknown>;
type Executor = (args: readonly unknown[], tables: Map<string, Map<string, Row>>) => { rows?: Row[]; changes?: number };

/**
 * D1 fake that understands exactly the statements the stores issue (matched
 * by shape). Every executed SQL text is kept in `log` so tests can assert it.
 */
export class FakeD1 implements D1DatabaseLike {
  readonly tables = new Map<string, Map<string, Row>>();
  readonly log: string[] = [];

  prepare(query: string): D1PreparedStatementLike {
    const sql = query.replace(/\s+/g, ' ').trim();
    const executor = FakeD1.executor(sql);
    const make = (args: readonly unknown[]): D1PreparedStatementLike => ({
      bind: (...values: unknown[]) => make(values),
      first: async <T,>() => {
        this.log.push(sql);
        // The fake returns whatever row shape the statement selected.
        return ((executor(args, this.tables).rows ?? [])[0] ?? null) as T | null;
      },
      run: async () => {
        this.log.push(sql);
        return { meta: { changes: executor(args, this.tables).changes ?? 0 } };
      },
    });
    return make([]);
  }

  static table(tables: Map<string, Map<string, Row>>, name: string): Map<string, Row> {
    let table = tables.get(name);
    if (table === undefined) {
      table = new Map();
      tables.set(name, table);
    }
    return table;
  }

  static executor(sql: string): Executor {
    let match: RegExpExecArray | null;
    if ((match = /^SELECT (\w+) FROM (\w+) WHERE key = \?1 AND expires_at > \?2$/.exec(sql))) {
      const [, column = '', name = ''] = match;
      return ([key, now], tables) => {
        const row = FakeD1.table(tables, name).get(String(key));
        return { rows: row !== undefined && Number(row['expires_at']) > Number(now) ? [{ [column]: row[column] }] : [] };
      };
    }
    if ((match = /^INSERT INTO (\w+) \(key, user_id, record, expires_at\) VALUES \(\?1, \?2, \?3, \?4\) ON CONFLICT\(key\) DO UPDATE SET/.exec(sql))) {
      const name = match[1] ?? '';
      return ([key, userId, record, expiresAt], tables) => {
        FakeD1.table(tables, name).set(String(key), { user_id: userId, record, expires_at: expiresAt });
        return { changes: 1 };
      };
    }
    if ((match = /^INSERT INTO (\w+) \(key, value, expires_at\) VALUES \(\?1, \?2, \?3\) ON CONFLICT\(key\) DO UPDATE SET value = excluded.value, expires_at = excluded.expires_at( WHERE \w+\.expires_at <= \?4)?$/.exec(sql))) {
      const name = match[1] ?? '';
      const conditional = match[2] !== undefined;
      return ([key, value, expiresAt, now], tables) => {
        const table = FakeD1.table(tables, name);
        const current = table.get(String(key));
        if (conditional && current !== undefined && Number(current['expires_at']) > Number(now)) return { changes: 0 };
        table.set(String(key), { value, expires_at: expiresAt });
        return { changes: 1 };
      };
    }
    if ((match = /^UPDATE (\w+) SET user_id = \?2, record = \?3, expires_at = \?4 WHERE key = \?1 AND expires_at > \?5$/.exec(sql))) {
      const name = match[1] ?? '';
      return ([key, userId, record, expiresAt, now], tables) => {
        const table = FakeD1.table(tables, name);
        const current = table.get(String(key));
        if (current === undefined || Number(current['expires_at']) <= Number(now)) return { changes: 0 };
        table.set(String(key), { user_id: userId, record, expires_at: expiresAt });
        return { changes: 1 };
      };
    }
    if ((match = /^UPDATE (\w+) SET value = \?2, expires_at = \?3 WHERE key = \?1 AND value = \?4 AND expires_at > \?5$/.exec(sql))) {
      const name = match[1] ?? '';
      return ([key, value, expiresAt, expected, now], tables) => {
        const table = FakeD1.table(tables, name);
        const current = table.get(String(key));
        if (current === undefined || current['value'] !== expected || Number(current['expires_at']) <= Number(now)) return { changes: 0 };
        table.set(String(key), { value, expires_at: expiresAt });
        return { changes: 1 };
      };
    }
    if ((match = /^DELETE FROM (\w+) WHERE key = \?1 AND value = \?2 AND expires_at > \?3$/.exec(sql))) {
      const name = match[1] ?? '';
      return ([key, expected, now], tables) => {
        const table = FakeD1.table(tables, name);
        const current = table.get(String(key));
        if (current === undefined || current['value'] !== expected || Number(current['expires_at']) <= Number(now)) return { changes: 0 };
        table.delete(String(key));
        return { changes: 1 };
      };
    }
    if ((match = /^DELETE FROM (\w+) WHERE (key|user_id) = \?1$/.exec(sql))) {
      const [, name = '', column = ''] = match;
      return ([value], tables) => {
        const table = FakeD1.table(tables, name);
        let changes = 0;
        for (const [key, row] of table) {
          if ((column === 'key' ? key : row['user_id']) === value) {
            table.delete(key);
            changes += 1;
          }
        }
        return { changes };
      };
    }
    if ((match = /^DELETE FROM (\w+) WHERE expires_at <= \?1$/.exec(sql))) {
      const name = match[1] ?? '';
      return ([now], tables) => {
        const table = FakeD1.table(tables, name);
        let changes = 0;
        for (const [key, row] of table) {
          if (Number(row['expires_at']) <= Number(now)) {
            table.delete(key);
            changes += 1;
          }
        }
        return { changes };
      };
    }
    throw new Error('FakeD1: unexpected SQL: ' + sql);
  }
}
