import type { AdoptionRow, Release, ReleaseStore, Timeline } from './types.js';

type Row = Readonly<Record<string, unknown>>;
type Run = (sql: string, values: readonly (string | number)[]) => Promise<readonly Row[]>;

/** The part of a D1 binding the store uses. */
export interface D1DatabaseLike {
  prepare(query: string): D1StatementLike;
}

export interface D1StatementLike {
  bind(...values: unknown[]): D1StatementLike;
  all(): Promise<{ results: unknown[] }>;
}

/** The part of a PostgreSQL client the store uses: `Pool` of `pg`, PGlite, or `fromPostgresJs` of `@tupik/postgres`. */
export interface PgQueryable {
  query(text: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
}

export interface SqlReleaseStoreOptions {
  /** Start of the name of the three tables. Default `tupik_updates`. */
  readonly prefix?: string;
}

function checkPrefix(prefix = 'tupik_updates'): string {
  if (!/^[a-z_][a-z0-9_]{0,40}$/.test(prefix)) throw new TypeError('prefix must be a lower-case SQL identifier of at most 41 characters');
  return prefix;
}

/** Migration SQL, the same for D1 and PostgreSQL. The stores never run it. */
export function releaseStoreSchema(options: SqlReleaseStoreOptions = {}): string {
  const prefix = checkPrefix(options.prefix);
  return `CREATE TABLE IF NOT EXISTS ${prefix}_releases (
  app_id text NOT NULL,
  channel text NOT NULL,
  release_id text NOT NULL,
  record text NOT NULL,
  PRIMARY KEY (app_id, channel, release_id)
);
CREATE TABLE IF NOT EXISTS ${prefix}_timelines (
  app_id text NOT NULL,
  channel text NOT NULL,
  platform text NOT NULL,
  runtime_version text NOT NULL,
  revision integer NOT NULL,
  record text NOT NULL,
  PRIMARY KEY (app_id, channel, platform, runtime_version)
);
CREATE TABLE IF NOT EXISTS ${prefix}_installs (
  app_id text NOT NULL,
  installation text NOT NULL,
  channel text NOT NULL,
  platform text NOT NULL,
  runtime_version text NOT NULL,
  release_id text NOT NULL,
  day bigint NOT NULL,
  PRIMARY KEY (app_id, installation)
);
CREATE INDEX IF NOT EXISTS ${prefix}_installs_day ON ${prefix}_installs (app_id, channel, day);
`;
}

/** The SQL that SQLite and PostgreSQL have in common. Every statement stands alone, so no transaction is needed. */
function createSqlReleaseStore(run: Run, options: SqlReleaseStoreOptions): ReleaseStore {
  const prefix = checkPrefix(options.prefix);
  const releases = `${prefix}_releases`;
  const timelines = `${prefix}_timelines`;
  const installs = `${prefix}_installs`;
  // Only this store writes the column.
  const parse = <T>(row: Row): T => JSON.parse(String(row['record'])) as T;

  return {
    async createRelease(release) {
      const rows = await run(
        `INSERT INTO ${releases} (app_id, channel, release_id, record) VALUES (?1, ?2, ?3, ?4) ON CONFLICT DO NOTHING RETURNING 1 AS ok`,
        [release.appId, release.channel, release.releaseId, JSON.stringify(release)],
      );
      return rows.length > 0;
    },
    async getRelease({ appId, channel, releaseId }) {
      const [row] = await run(`SELECT record FROM ${releases} WHERE app_id = ?1 AND channel = ?2 AND release_id = ?3`, [appId, channel, releaseId]);
      return row === undefined ? undefined : parse<Release>(row);
    },
    async listReleases(appId) {
      return (await run(`SELECT record FROM ${releases} WHERE app_id = ?1`, [appId])).map((row) => parse<Release>(row));
    },
    async deleteRelease({ appId, channel, releaseId }) {
      await run(`DELETE FROM ${releases} WHERE app_id = ?1 AND channel = ?2 AND release_id = ?3`, [appId, channel, releaseId]);
    },
    async getTimeline({ appId, channel, platform, runtimeVersion }) {
      const [row] = await run(
        `SELECT record, revision FROM ${timelines} WHERE app_id = ?1 AND channel = ?2 AND platform = ?3 AND runtime_version = ?4`,
        [appId, channel, platform, runtimeVersion],
      );
      return row === undefined ? undefined : { timeline: parse<Timeline>(row), revision: Number(row['revision']) };
    },
    async saveTimeline({ appId, channel, platform, runtimeVersion }, timeline, expected) {
      const key = [appId, channel, platform, runtimeVersion];
      const record = JSON.stringify(timeline);
      const rows =
        expected === undefined
          ? await run(
              `INSERT INTO ${timelines} (app_id, channel, platform, runtime_version, revision, record) VALUES (?1, ?2, ?3, ?4, 1, ?5) ON CONFLICT DO NOTHING RETURNING 1 AS ok`,
              [...key, record],
            )
          : await run(
              `UPDATE ${timelines} SET record = ?5, revision = revision + 1 WHERE app_id = ?1 AND channel = ?2 AND platform = ?3 AND runtime_version = ?4 AND revision = ?6 RETURNING 1 AS ok`,
              [...key, record, expected],
            );
      return rows.length > 0;
    },
    async recordInstall({ appId, installation, channel, platform, runtimeVersion, releaseId, day }) {
      // The second report of a day changes nothing, and then nothing is written.
      await run(
        `INSERT INTO ${installs} AS t (app_id, installation, channel, platform, runtime_version, release_id, day) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7) ` +
          'ON CONFLICT (app_id, installation) DO UPDATE SET channel = excluded.channel, platform = excluded.platform, ' +
          'runtime_version = excluded.runtime_version, release_id = excluded.release_id, day = excluded.day ' +
          'WHERE t.day <> excluded.day OR t.release_id <> excluded.release_id OR t.channel <> excluded.channel OR t.runtime_version <> excluded.runtime_version',
        [appId, installation, channel, platform, runtimeVersion, releaseId, day],
      );
    },
    async adoption(appId, channel, sinceDay) {
      const rows = await run(
        `SELECT platform, runtime_version, release_id, count(*) AS installations FROM ${installs} WHERE app_id = ?1 AND channel = ?2 AND day >= ?3 ` +
          'GROUP BY platform, runtime_version, release_id ORDER BY count(*) DESC, release_id LIMIT 500',
        [appId, channel, sinceDay],
      );
      return rows.map((row) => ({
        platform: row['platform'] as AdoptionRow['platform'], // written from a checked value
        runtimeVersion: String(row['runtime_version']),
        releaseId: String(row['release_id']),
        installations: Number(row['installations']),
      }));
    },
    async deleteInstalls(appId, beforeDay) {
      await run(`DELETE FROM ${installs} WHERE app_id = ?1 AND day < ?2`, [appId, beforeDay]);
    },
  };
}

/** `ReleaseStore` on Cloudflare D1. */
export function createD1ReleaseStore(database: D1DatabaseLike, options: SqlReleaseStoreOptions = {}): ReleaseStore {
  return createSqlReleaseStore(async (sql, values) => (await database.prepare(sql).bind(...values).all()).results as Row[], options);
}

/** `ReleaseStore` on PostgreSQL. The store never opens or closes connections. */
export function createPgReleaseStore(client: PgQueryable, options: SqlReleaseStoreOptions = {}): ReleaseStore {
  return createSqlReleaseStore(async (sql, values) => (await client.query(sql.replace(/\?(\d)/g, '$$$1'), [...values])).rows as Row[], options);
}
