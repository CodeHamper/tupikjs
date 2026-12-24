import { DatabaseSync } from 'node:sqlite';
import type { SQLInputValue } from 'node:sqlite';
import { D1SessionStore, D1TtlStore } from '../index.js';
import type { D1BatchDatabaseLike, D1PreparedStatementLike, KVNamespaceLike } from '../index.js';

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

/** Values the stores bind. D1 takes no `undefined`, and neither does SQLite. */
function bindable(value: unknown): SQLInputValue {
  if (value === null || typeof value === 'string' || typeof value === 'number') return value;
  throw new TypeError(`D1: cannot bind a value of type ${typeof value}`);
}

/**
 * D1 over an in-memory SQLite, so the statements of the stores run on a real SQL engine. The default tables of both
 * D1 stores exist from the start; `schema` replaces them. Each statement runs after a turn of the event loop, as over
 * the network, so concurrent calls interleave between statements and never inside one. Every executed SQL text is kept
 * in `log`.
 */
export class SqliteD1 implements D1BatchDatabaseLike {
  readonly sqlite = new DatabaseSync(':memory:');
  readonly log: string[] = [];
  /** Awaited right before each statement of `prepare`, so a test can run another request at that point. */
  beforeStatement: () => Promise<void> = async () => undefined;
  /** What `batch` runs for a statement of `prepare`. */
  readonly #steps = new WeakMap<D1PreparedStatementLike, () => unknown>();

  constructor(schema = `${D1TtlStore.schema()}\n${D1SessionStore.schema()}`) {
    this.sqlite.exec(schema);
  }

  prepare(query: string): D1PreparedStatementLike {
    const execute = async <T>(run: () => T): Promise<T> => {
      await new Promise((resolve) => setImmediate(resolve));
      await this.beforeStatement();
      this.log.push(query);
      return run();
    };
    const make = (args: readonly SQLInputValue[]): D1PreparedStatementLike => {
      const run = () => ({ meta: { changes: Number(this.sqlite.prepare(query).run(...args).changes) } });
      const statement: D1PreparedStatementLike = {
        bind: (...values) => make(values.map(bindable)),
        // The caller names the shape of the row its own statement selects.
        first: <T,>() => execute(() => (this.sqlite.prepare(query).get(...args) ?? null) as T | null),
        run: () => execute(run),
      };
      this.#steps.set(statement, run);
      return statement;
    };
    return make([]);
  }

  async batch(statements: D1PreparedStatementLike[]): Promise<unknown[]> {
    await new Promise((resolve) => setImmediate(resolve));
    this.sqlite.exec('BEGIN');
    try {
      const results = statements.map((statement) => this.#steps.get(statement)?.());
      this.sqlite.exec('COMMIT');
      return results;
    } catch (error) {
      this.sqlite.exec('ROLLBACK');
      throw error;
    }
  }

  /** Every row of `table`, expired ones included. */
  rows(table: string): Record<string, unknown>[] {
    return this.sqlite.prepare(`SELECT * FROM ${table} ORDER BY key`).all();
  }
}
