/**
 * Duck-typed Cloudflare bindings shared by the stores (no import of
 * `cloudflare:workers`, no dependency on `@cloudflare/workers-types`).
 */

/** Per-request platform data handed to stores (the Workers `env`, for bindings). */
export interface StoreContext {
  readonly env: unknown;
}

/** A binding instance, or a function that reads it from the Workers `env` of the request. */
export type BindingSource<T> = T | ((env: unknown) => T | undefined);

/** Resolves `source` against the request `env`; throws when the binding is missing. */
export function resolveBinding<T>(source: BindingSource<T>, context: StoreContext | undefined, label: string): T {
  if (typeof source !== 'function') return source;
  // `T` is always an object binding, never a function, so a function source is the resolver.
  const binding = (source as (env: unknown) => T | undefined)(context?.env);
  if (binding === undefined || binding === null) {
    throw new Error(`${label}: binding not found in env; check the wrangler configuration`);
  }
  return binding;
}

/** The subset of a Workers KV namespace the stores use. */
export interface KVNamespaceLike {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
  list(options?: { prefix?: string; cursor?: string }): Promise<{
    keys: ReadonlyArray<{ name: string }>;
    list_complete: boolean;
    cursor?: string;
  }>;
}

/** The subset of a D1 prepared statement the stores use. */
export interface D1PreparedStatementLike {
  bind(...values: unknown[]): D1PreparedStatementLike;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ meta?: { changes?: number } }>;
}

/** The subset of a D1 database binding the stores use. */
export interface D1DatabaseLike {
  prepare(query: string): D1PreparedStatementLike;
}

/** SQL identifier accepted as a table name (no quoting needed, no injection). */
export function checkTableName(table: string, label: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(table)) throw new TypeError(`${label}: table must be a plain SQL identifier`);
  return table;
}

/** Workers KV refuses `expirationTtl` under 60 seconds. */
export function kvTtlSeconds(ttlMs: number): number {
  return Math.max(60, Math.ceil(ttlMs / 1000));
}

/** Every key under `prefix`, following the KV list cursor. */
export async function listKvKeys(kv: KVNamespaceLike, prefix: string): Promise<string[]> {
  const names: string[] = [];
  let cursor: string | undefined;
  do {
    const page = await kv.list(cursor === undefined ? { prefix } : { prefix, cursor });
    for (const key of page.keys) names.push(key.name);
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor !== undefined);
  return names;
}

export interface PurgeOptions {
  /** Most rows one statement deletes. Default 1000. */
  batch?: number;
}

/**
 * Deletes the expired rows of a store table; returns how many. One bounded statement at a time: D1 stops a statement
 * after 30 s, and other queries of the database run between two of them.
 */
export async function purgeExpiredRows(db: D1DatabaseLike, table: string, now: number, options: PurgeOptions, label: string): Promise<number> {
  const batch = options.batch ?? 1000;
  if (!Number.isSafeInteger(batch) || batch < 1) throw new RangeError(`${label}: batch must be an integer >= 1`);
  const statement = db.prepare(`DELETE FROM ${table} WHERE key IN (SELECT key FROM ${table} WHERE expires_at <= ?1 LIMIT ?2)`);
  let total = 0;
  for (;;) {
    const deleted = (await statement.bind(now, batch).run()).meta?.changes ?? 0;
    total += deleted;
    if (deleted < batch) return total;
  }
}
