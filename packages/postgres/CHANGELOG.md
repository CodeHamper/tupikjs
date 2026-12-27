# @tupik/postgres

## 0.3.1

### Patch Changes

- 42e8699: Tests only: the expiry cases no longer depend on one-second windows. The published code does not change.

## 0.3.0

### Minor Changes

- ebcba03: `PgSessionStore` has `destroy`: a logout also ends the session when another request rotated it meanwhile. It takes effect
  with the version of `@tupik/middleware` that calls the new method. The table does not change.

## 0.2.0

### Minor Changes

- 008fe0b: `onceInTransaction(tx, { key, fingerprint, ttlMs, table? }, work)` runs an operation once per key, in your transaction.
  
  The key, the stored result and what `work` writes through `tx` are committed together, so a crash, an error or a lost
  answer of `COMMIT` leaves either all of them or none. A repeat gets `{ replayed: true, result }`; the same key with
  another fingerprint throws `IdempotencyKeyReusedError`. Concurrent calls with one key wait for the first, so set a
  `lock_timeout`. It uses a table of `PgTtlStore` and fails before writing anything when `tx` is not inside a transaction.

### Patch Changes

- 008fe0b: `PgSessionStore` has `rotate`: `rotate()` of a session is one statement, so it no longer loses an `update()` that another
  request made at the same time. It takes effect with the version of `@tupik/middleware` that calls the new method.

## 0.1.0

### Minor Changes

- a628dc5: New package: PostgreSQL stores for the middlewares, shared by every instance of the app.
  
  - `PgTtlStore` for `idempotency` and `webhookSignature`, `PgSessionStore` for `session` and `PgRateLimitStore` for
    `rateLimit`. Each method is one atomic statement on the clock of the database.
  - You bring the client: `pg` and PGlite as they are, `postgres` and the SQL client of Bun through `fromPostgresJs`, and
    `perRequest` for platforms where a connection lives as long as a request (Workers with Hyperdrive).
  - `schema()` on each store returns the SQL for your migration; the stores never change the database schema.
    `purgeExpired()` deletes expired rows in batches.
