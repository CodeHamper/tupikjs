---
'@tupik/middleware': minor
---

- `idempotency({ pendingTtlMs })`: how long an unfinished attempt holds its key, apart from how long a response is
  replayed (`ttlMs`). It bounds the `409 IDEMPOTENCY_IN_PROGRESS` that retries get after a process died inside the
  handler. The default is `ttlMs`, as before. Keep it above the longest run of the handler.
- `TtlStore` has two optional methods, `setIf(key, expected, value, ttlMs)` and `deleteIf(key, expected)`: write or
  delete only over a live value equal to `expected`, in one atomic step. `MemoryTtlStore` and `D1TtlStore` implement
  them; the table of `D1TtlStore` does not change.
