---
"@tupik/testing": minor
---

Contract suites for adapter authors: `storageContract` and `ttlStoreContract`.

- `storageContract({ create })` returns the cases a key/value storage with optional TTL must pass (`get`, `set`,
  `delete`, `clear` and, when present, `keys`), the interface of `Storage` in `@tupik/infra`.
- `ttlStoreContract({ create })` returns the cases a store whose writes always carry a TTL must pass (`get`, `add`,
  `set`, `delete`), the interface `idempotency` and `webhookSignature` of `@tupik/middleware` take. It includes a
  case that calls `add` concurrently for one key and expects exactly one winner; `atomicAdd: false` leaves it out.
- Each case is `{ name, run }`, to register with any test runner (`it(c.name, c.run)`), creates its own adapter
  through `create(now)` and rejects with a message naming the rule and what the adapter answered.
- Expiry is checked on the clock handed to `create`, without waiting. For a backend with its own clock, `elapse`
  (a real sleep) and a short `ttlMs` do the same against the real thing.
- The interfaces are described structurally (`StorageAdapter`, `TtlStoreAdapter`): the package gains no dependency.
