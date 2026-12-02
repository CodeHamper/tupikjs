import { readdirSync, readFileSync } from 'node:fs';
import type { SQLInputValue } from 'node:sqlite';
import type { D1, D1Statement } from '../../src/db.js';

// Loaded at runtime: Vite (under Vitest) does not know `node:sqlite` yet and fails a static import.
const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
const MIGRATIONS = new URL('../../migrations/', import.meta.url);

/** D1 over Node's built-in SQLite (same engine as D1), with the versioned migrations applied. */
export function createD1(): D1 {
  const sqlite = new DatabaseSync(':memory:');
  for (const file of readdirSync(MIGRATIONS).filter((name) => name.endsWith('.sql')).sort()) {
    sqlite.exec(readFileSync(new URL(file, MIGRATIONS), 'utf8'));
  }

  const statement = (sql: string, values: SQLInputValue[] = []): D1Statement => ({
    bind: (...next) => statement(sql, next as SQLInputValue[]),
    first: async <T>() => (sqlite.prepare(sql).get(...values) as T | undefined) ?? null,
    all: async <T>() => ({ results: sqlite.prepare(sql).all(...values) as T[] }),
    run: async () => ({ meta: { changes: Number(sqlite.prepare(sql).run(...values).changes) } }),
  });

  return {
    prepare: (sql) => statement(sql),
    // D1 runs a batch as one transaction.
    batch: async (statements) => {
      sqlite.exec('BEGIN');
      try {
        const results = [];
        for (const item of statements) results.push(await item.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
  };
}
