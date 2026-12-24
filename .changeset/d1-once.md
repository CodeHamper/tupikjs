---
'@tupik/middleware': minor
---

`onceInBatch(db, { key, fingerprint, ttlMs, result }, statements)` commits a D1 batch once per idempotency key. The key,
the result and the statements are one transaction, so a failed statement leaves nothing behind and the key free, and a
repeat gets `{ replayed: true, result }`. The same key with another fingerprint throws `IdempotencyKeyReusedError`. It
uses a table of `D1TtlStore`.
