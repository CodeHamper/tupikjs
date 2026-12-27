import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import postgres from 'postgres';
import { fromPostgresJs } from '../index.js';
import type { PgQueryable } from '../index.js';

/**
 * A server for the tests that need one (`postgres://...`), with a database they may write to. Without it only PGlite
 * runs: the same SQL on one connection, which says nothing about concurrency.
 */
export const SERVER_URL = process.env['TUPIK_POSTGRES_URL'];

export interface Backend {
  readonly client: PgQueryable;
  close(): Promise<void>;
}

export async function pglite(): Promise<Backend> {
  const database = await PGlite.create();
  return { client: database, close: () => database.close() };
}

export async function pgPool(max = 20): Promise<Backend & { readonly pool: pg.Pool }> {
  const pool = new pg.Pool({ connectionString: SERVER_URL, max, connectionTimeoutMillis: 10_000 });
  pool.on('error', () => undefined);
  return { pool, client: pool, close: () => pool.end() };
}

export async function postgresJs(): Promise<Backend> {
  const sql = postgres(SERVER_URL ?? '', { max: 20, connect_timeout: 10, onnotice: () => undefined });
  return { client: fromPostgresJs(sql), close: () => sql.end() };
}

/** `Date`: the clock of the database is the one of this process, so a test can move it. `server`: it can only wait. */
export type DatabaseClock = 'Date' | 'server';

type NamedBackend = readonly [name: string, open: () => Promise<Backend>, clock: DatabaseClock];
const onServer: readonly NamedBackend[] = [['pg', pgPool, 'server'], ['postgres.js', postgresJs, 'server']];

export const backends: readonly NamedBackend[] = [['PGlite', pglite, 'Date'], ...(SERVER_URL === undefined ? [] : onServer)];

let tables = 0;

/** A table name no other test uses, even on a server that several runs share. */
export function freshTable(): string {
  tables += 1;
  return `t_${crypto.randomUUID().slice(0, 8)}_${tables}`;
}

/** Runs the statements of a `schema()` one by one: a prepared statement holds only one. */
export async function migrate(client: PgQueryable, sql: string): Promise<void> {
  for (const statement of sql.split(';').filter((each) => each.trim() !== '')) await client.query(statement);
}
