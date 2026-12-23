---
'@tupik/testing': minor
---

New contract suites for store adapters: `sessionStoreContract` and `rateLimitStoreContract`, next to `ttlStoreContract`.
They cover what `session` and `rateLimit` of `@tupik/middleware` rely on: a revoked session never comes back, a renewal
never undoes an update, a window does not move with its hits, and concurrent hits all count. `atomic: false` leaves the
races out for a backend without a conditional write.

`ttlStoreContract` has new cases: concurrent `add` on an expired key, concurrent `setIf`, `setIf` against `deleteIf`,
text with NUL and quotes, and keys that differ only in case or punctuation. An adapter that breaks one of these rules
passed before and fails now.
