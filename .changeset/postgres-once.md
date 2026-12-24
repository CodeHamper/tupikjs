---
'@tupik/postgres': minor
---

`onceInTransaction(tx, { key, fingerprint, ttlMs, table? }, work)` runs an operation once per key, in your transaction.

The key, the stored result and what `work` writes through `tx` are committed together, so a crash, an error or a lost
answer of `COMMIT` leaves either all of them or none. A repeat gets `{ replayed: true, result }`; the same key with
another fingerprint throws `IdempotencyKeyReusedError`. Concurrent calls with one key wait for the first, so set a
`lock_timeout`. It uses a table of `PgTtlStore` and fails before writing anything when `tx` is not inside a transaction.
