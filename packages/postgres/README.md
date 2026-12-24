# @tupik/postgres

PostgreSQL stores for the middlewares of **Tupik**: idempotency keys and webhook deliveries, sessions and rate limits
that every instance of the app shares, plus `onceInTransaction`, which commits an idempotency key together with your data.
You bring the driver and create the tables; the package has no runtime
dependencies and never opens a connection.

The version is `0.x`: a minor may change the API.

## Install

```bash
npm install @tupik/postgres @tupik/middleware pg
```

`pg` is one option. Any client below works:

| Client | How to pass it |
| --- | --- |
| `pg` (`Pool`), PGlite | as it is |
| `postgres` (postgres.js), Bun `SQL` | `fromPostgresJs(sql)` |
| Another driver | an object with `query(text, values)` that resolves to `{ rows }`, with `$1` placeholders |

## Create the tables

`schema()` returns the SQL. Put it in a migration, with the tool you already use. The stores never create or change a
table, so the role of the app needs only `SELECT`, `INSERT`, `UPDATE` and `DELETE` on them.

```ts
import { PgRateLimitStore, PgSessionStore, PgTtlStore } from '@tupik/postgres';

console.log(PgTtlStore.schema()); // tupik_kv
console.log(PgSessionStore.schema()); // tupik_sessions
console.log(PgRateLimitStore.schema()); // tupik_rate_limits
```

Another name goes to both sides: `PgTtlStore.schema('app.idempotency')` and
`new PgTtlStore({ client, table: 'app.idempotency' })`. A name is lower-case letters, digits and `_`, at most 54 characters, with an optional schema.

## Node.js and Bun

One pool per process, shared by the stores:

```ts
import { createApp, createModule } from '@tupik/core';
import { clientIp, getClientIp, idempotency, rateLimit, session } from '@tupik/middleware';
import { PgRateLimitStore, PgSessionStore, PgTtlStore } from '@tupik/postgres';
import { Pool } from 'pg';

const client = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  connectionTimeoutMillis: 5_000, // pg waits forever by default
  statement_timeout: 5_000,
});
client.on('error', (error) => console.error('idle PostgreSQL connection failed:', error.message));

const sessions = session<{ cart: string[] }>({ store: new PgSessionStore({ client }) });

const api = createModule('/api')
  .use(clientIp({ trust: 'proxy' }))
  .use(rateLimit({ windowMs: 60_000, limit: 100, keyGenerator: getClientIp, store: new PgRateLimitStore({ client }) }))
  .use(sessions)
  .use(idempotency({ store: new PgTtlStore({ client }), principal: async (ctx) => (await ctx.getPrincipal())?.id }))
  .post('/orders', { access: 'authenticated', handler: (ctx) => ctx.status(201).json({ by: ctx.principal.id }) });

export const app = createApp({ authenticate: (ctx) => findUser(sessions.get(ctx).userId) }).register(api);
```

With `postgres` or the SQL client of Bun:

```ts
import { fromPostgresJs, PgTtlStore } from '@tupik/postgres';
import postgres from 'postgres';

const store = new PgTtlStore({ client: fromPostgresJs(postgres(process.env.DATABASE_URL!)) });
```

## Run an operation once, in your transaction

`idempotency` stores the key in one transaction and your handler writes in another. If the process dies between the two,
nobody knows whether the operation happened. `onceInTransaction` puts both in one: the key, the result and your writes
are committed together, or none of them is.

```ts
import { onceInTransaction } from '@tupik/postgres';
import type { Pool } from 'pg';

export async function createOrder(pool: Pool, userId: string, key: string, order: { sku: string; hash: string }) {
  const tx = await pool.connect(); // one connection for the whole transaction, not the pool
  let broken: unknown;
  try {
    await tx.query("BEGIN; SET LOCAL lock_timeout = '3s'; SET LOCAL statement_timeout = '5s'");
    const outcome = await onceInTransaction(
      tx,
      { key: `orders:${userId}:${key}`, fingerprint: order.hash, ttlMs: 24 * 60 * 60_000 },
      async () => {
        const { rows } = await tx.query('INSERT INTO orders (user_id, sku) VALUES ($1, $2) RETURNING id', [userId, order.sku]);
        return { id: rows[0].id as string };
      },
    );
    await tx.query('COMMIT');
    return outcome; // { replayed: false, result }, then { replayed: true, result } for each repeat
  } catch (error) {
    await tx.query('ROLLBACK').catch((failure) => (broken = failure));
    throw error;
  } finally {
    tx.release(broken !== undefined); // a connection that cannot roll back is closed
  }
}
```

With `postgres` or Bun `SQL`, `sql.begin` opens the transaction and rolls back on a throw:
`sql.begin((tx) => onceInTransaction(fromPostgresJs(tx), options, work))`. With PGlite, `db.transaction((tx) => ...)`.

- **Every write goes through `tx`.** A query sent to the pool inside `work` is outside the transaction.
- **No external calls in `work`.** A rollback does not undo a request to a payment gateway or an e-mail, and the
  transaction stays open while it runs. Write the intent in the transaction, call the provider after `COMMIT` with the
  same key as its idempotency key, and store the outcome.
- **A throw frees the key.** Roll back and the next attempt runs `work` again. After a lost connection, or no answer to
  `COMMIT`, call again with the same key: it replays when the first attempt was committed and runs when it was not.
- **Concurrent calls with one key wait** for the first transaction to end, and then replay its result or, after a
  rollback, run. `lock_timeout` limits that wait (SQLSTATE `55P03`; answer `409` and let the client retry) and
  `statement_timeout` limits each statement. Set `idle_in_transaction_session_timeout` on the role too: a process that
  hangs in `work` holds the key. A replay holds the key until its own transaction ends.
- **Another request with the same key** throws `IdempotencyKeyReusedError` (`code: 'IDEMPOTENCY_KEY_REUSED'`; the
  `idempotency` middleware answers `422` there). `fingerprint` tells requests apart: use a hash of the body.
- **The key is yours to scope.** Put the user and the operation in it, or one user can read the result of another.
- `result` is stored as JSON: a replay gets a `Date` back as text. It is kept for `ttlMs` after `work` ends.
- Outside a transaction (a pool, or no `BEGIN`) it throws before writing anything.
- One key per transaction. Two, taken in a different order by two transactions, can deadlock.
- Under `REPEATABLE READ` or `SERIALIZABLE` a race is a serialization error (`40001`): run the transaction again.

The keys go to a table of `PgTtlStore` (`table`, default `tupik_kv`), next to the entries of the store and apart from
them. `purgeExpired()` of that store removes both. Do not put `idempotency` on the same route: one of them is enough.

## Cloudflare Workers with Hyperdrive

A connection cannot outlive the request that opened it, so the client comes from a function. `perRequest` runs it once
per request and shares the client between the stores that receive the same source:

```ts
import { idempotency, session } from '@tupik/middleware';
import { perRequest, PgSessionStore, PgTtlStore } from '@tupik/postgres';
import { Pool } from 'pg';

interface Env {
  HYPERDRIVE: { connectionString: string };
}

const client = perRequest((env) => new Pool({ connectionString: (env as Env).HYPERDRIVE.connectionString, max: 1 }));

const sessions = session({ store: new PgSessionStore({ client }) });
const once = idempotency({ store: new PgTtlStore({ client }), principal: false });
```

`pg` needs the `nodejs_compat` flag. Hyperdrive caches repeated reads by default, and its documentation says that a
query with `now()` is not cached; every read of these stores has it, so a revoked session is not served from that cache.

## Clean up

A read never returns an expired row, so cleaning up only frees space. Call `purgeExpired()` on a schedule, from any
number of instances:

```ts
const ttl = new PgTtlStore({ client });
setInterval(() => void ttl.purgeExpired().catch(reportError), 10 * 60_000).unref();
```

It deletes 1000 rows per statement (`purgeExpired(context, { batch })`) until none is left and returns how many. On
Workers call it from a Cron Trigger with the bindings: `purgeExpired({ env })`.

There is no index on `expires_at`: each write would have to update it, and only the purge would read it. If the purge of
a table with millions of live rows gets slow, add one: `CREATE INDEX ON tupik_kv (expires_at)`.

## What each store guarantees

Every method is one statement, so it is atomic between instances and works behind a pooler in transaction mode. The
expiry follows the clock of the database, the same one for every instance.

| Store | For | Guarantee |
| --- | --- | --- |
| `PgTtlStore` | `idempotency`, `webhookSignature` | One of any number of concurrent requests takes an absent or expired key; an attempt finishes only its own entry |
| `PgSessionStore` | `session` | Revocation is immediate; a renewal changes only the expiry; no write brings back a deleted session; a rotation is one step, and a logout next to it ends the session |
| `PgRateLimitStore` | `rateLimit` | Every hit counts, one fixed window per key |

The table of `PgRateLimitStore` is `UNLOGGED`: a busy key is much faster, and the counters start again after a crash of
the server or a failover. Do not make the other two unlogged: a lost idempotency key can mean a second charge.

## Limits

- **With `idempotency`, the key and your data are separate transactions.** If the process dies between the commit of
  your handler and the write of the response, retries answer `409` until `pendingTtlMs`, and one after that runs the
  handler again. When the operation is a write to this database, use `onceInTransaction`. When it is a call to a provider,
  pass the key on to it.
- **Rate limiting writes to the database for each request.** Under a flood the writes to one key queue up in the pool.
  Keep a limit at the edge or the proxy as well, and use the pool of the limiter for nothing else if it is busy.
  `RedisRateLimitStore` of [`@tupik/redis`](../redis) keeps that load off the database.
- **Sessions carry the clock of the app.** `expiresAt` is computed by the app and compared with the clock of the
  database: keep both in sync (NTP). The same goes for the `ratelimit-reset` header.
- **Isolation.** The statements expect `READ COMMITTED`, the default. A role with `default_transaction_isolation` set to
  a higher level gets serialization errors under contention.
- **Replicas.** Point the stores at the primary: a replica may not have a revocation yet.
- **PgBouncer.** With `postgres` in transaction mode, prepared statements need `max_prepared_statements` above 0;
  otherwise create the client with `prepare: false`. `pg` prepares nothing here.
- Keys and user ids are `text`, which cannot hold a NUL character. Values can.

The stores log nothing and pass the errors of the driver on. TLS, credentials and the permissions of the role belong to
the client you create.

## Tested with

The contract suites of [`@tupik/testing`](../testing) (`ttlStoreContract`, `sessionStoreContract`,
`rateLimitStoreContract`) run in CI on PGlite and on PostgreSQL 15 and 19 with `pg`, `postgres` and the SQL client of
Bun, with races over 20 connections. `onceInTransaction` runs on the same drivers and versions: 40 concurrent calls with
one key, and 100 operations sent by 5 clients each with errors, killed connections and lost answers of `COMMIT`, which
leave exactly 100 effects. Hyperdrive was tried with its local emulation only. Neon, Supabase, PgBouncer and a
deployed Hyperdrive were not tried; the driver of Neon has a `Pool` with the interface of `pg`.

## API

| Export | Description |
| --- | --- |
| `new PgTtlStore({ client, table?, now? })` | `TtlStore`: `get`, `add`, `set`, `delete`, `setIf`, `deleteIf` |
| `new PgSessionStore({ client, table?, now? })` | `SessionStore`: `get`, `set`, `delete`, `destroy`, `deleteByUser`, `touch`, `extend`, `rotate` |
| `new PgRateLimitStore({ client, table?, now? })` | `RateLimitStore`: `get`, `increment` |
| `Store.schema(table?)` | Static, on each store: the SQL that creates its table |
| `store.purgeExpired(context?, { batch? })` | On each store: deletes expired rows, answers how many |
| `onceInTransaction(tx, { key, fingerprint, ttlMs, table? }, work)` | Runs `work` once per key in the open transaction of `tx`; answers `{ replayed, result }` |
| `IdempotencyKeyReusedError` | Thrown for a key that was used with another fingerprint |
| `perRequest(create)` | A client source that calls `create(env)` once per request |
| `fromPostgresJs(sql)` | A client over `postgres` or Bun `SQL` |
| `PgQueryable`, `PgSource`, `PgStoreOptions`, `PgPurgeOptions`, `PgOnceOptions`, `PgOnceResult`, `UnsafeSql` | Types |

`now` replaces the clock of the database, for tests.

## License

MIT
