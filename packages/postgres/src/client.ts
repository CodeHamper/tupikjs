import type { StoreContext } from '@tupik/middleware';

/**
 * What the stores need from a driver: run one statement with `$1`, `$2`... and answer its rows. `Pool` and `Client` of
 * `pg` and PGlite have this shape already; `fromPostgresJs` gives it to `postgres` and to the SQL client of Bun.
 */
export interface PgQueryable {
  query(text: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
}

/**
 * A client, or a function that gives the client of a request from its `env` (Workers bindings). The function runs on
 * every store call: wrap it in `perRequest` when it opens a connection.
 */
export type PgSource = PgQueryable | ((env: unknown, context: StoreContext | undefined) => PgQueryable | undefined);

/** The client of this call. `label` names the store in the error. */
export function resolveClient(source: PgSource, context: StoreContext | undefined, label: string): PgQueryable {
  const client: unknown = typeof source === 'function' ? source(context?.env, context) : source;
  if (client === undefined || client === null) throw new Error(`${label}: no PostgreSQL client for this request; check the binding in env`);
  if (typeof (client as Partial<PgQueryable>).query !== 'function') {
    throw new TypeError(`${label}: the client has no query(text, values) method; wrap a postgres.js or Bun client in fromPostgresJs()`);
  }
  return client as PgQueryable;
}

/**
 * One client per request, for platforms where a connection cannot outlive the request that opened it (Workers).
 * `create` runs at the first store call of a request; every store that shares the returned source shares the client.
 */
export function perRequest(create: (env: unknown) => PgQueryable | undefined): PgSource {
  const clients = new WeakMap<StoreContext, PgQueryable>();
  return (env, context) => {
    if (context === undefined) return create(env);
    const known = clients.get(context);
    if (known !== undefined) return known;
    const client = create(env);
    if (client !== undefined) clients.set(context, client);
    return client;
  };
}

/** The part of a `postgres` (postgres.js) or Bun `SQL` client that runs a statement given as text. */
export interface UnsafeSql {
  unsafe(text: string, values?: unknown[], options?: { prepare?: boolean }): PromiseLike<Iterable<unknown>>;
}

/**
 * `PgQueryable` over a `postgres` (postgres.js) or Bun `SQL` client. Statements are prepared unless the client itself
 * was created with `prepare: false`.
 */
export function fromPostgresJs(sql: UnsafeSql): PgQueryable {
  // `unsafe` means that the text is not a template: the stores pass every value as a parameter.
  return { query: async (text, values = []) => ({ rows: [...(await sql.unsafe(text, values, { prepare: true }))] }) };
}
