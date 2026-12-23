---
'@tupik/testing': minor
---

- `createTestClock()`: a clock for the `now` option of stores and middleware. Rate limit windows and TTLs are tested
  with `clock.advance(60_000)` instead of a sleep.
- `injectFaults(target, { increment: 3 })`: a store or client whose chosen calls fail, before the work or after it
  (`when: 'after'`), with a count of the calls made.
- `ttlStoreContract` checks `setIf` and `deleteIf` when the store has them.
