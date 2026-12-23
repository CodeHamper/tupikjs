# @tupik/postgres

## 0.1.0

### Minor Changes

- a628dc5: New package: PostgreSQL stores for the middlewares, shared by every instance of the app.
  
  - `PgTtlStore` for `idempotency` and `webhookSignature`, `PgSessionStore` for `session` and `PgRateLimitStore` for
    `rateLimit`. Each method is one atomic statement on the clock of the database.
  - You bring the client: `pg` and PGlite as they are, `postgres` and the SQL client of Bun through `fromPostgresJs`, and
    `perRequest` for platforms where a connection lives as long as a request (Workers with Hyperdrive).
  - `schema()` on each store returns the SQL for your migration; the stores never change the database schema.
    `purgeExpired()` deletes expired rows in batches.
