---
'@tupik/middleware': minor
---

`idempotency()` makes the missing `principal` visible. Without a `principal`, every caller shares the keys, so a second caller who sends the same key and body gets the first caller's response. That behaviour is unchanged.

- Routes behind an `idempotency()` without `principal` carry the route tag `idempotency-without-principal` (`IDEMPOTENCY_WITHOUT_PRINCIPAL_TAG`), which `tupik audit` can read.
- New `principal: false` states that sharing keys is deliberate. It removes the tag and the warning below.
- A request on an authenticated route that reaches `idempotency()` without `principal` logs one `console.warn` per route, naming the route and the fix. Nothing becomes mandatory in 1.x; a future major will require `principal` or `principal: false`.
