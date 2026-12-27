---
"@tupik/testing": patch
---

The store contracts tolerate a slow machine when `elapse` really waits. An entry that has to be live is now read at least half a `ttlMs` before it expires (it was a quarter in some cases), and the cases of `ttlStoreContract` that do not look at the expiry use a long TTL. `ttlStoreContract` also notices a refused `add` that extends the stored value when the waits run late. With real waits, use a `ttlMs` of a few seconds: half of it is the slack. The longest case now waits `3 * ttlMs` in all (it was `2.5 * ttlMs`), so give the tests a timeout above that: with `ttlMs: 2000` it waits 6 s, more than the 5 s default of Vitest.
