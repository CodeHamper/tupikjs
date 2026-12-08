---
'@tupik/password': patch
---

`verifyPassword` now refuses a stored PHC string whose costs exceed `maxMemoryCost` (262144 KiB by default), `maxTimeCost` (10) or `maxParallelism` (16), throwing `RangeError` before any hashing. A hostile or corrupted hash used to run with whatever it asked for: up to 1 GiB of wasm memory that is never released, or billions of passes. The new `VerifyOptions` fields raise the limits for hashes you made with higher costs.

A PHC salt or tag longer than 1024 bytes now makes the string malformed (`parsePhc` returns `undefined`, `verifyPassword` throws `TypeError`, `needsRehash` returns `true`) instead of being decoded in full and rejected later with a `RangeError`.

After the wasm instance traps, a later failed `initPassword` no longer falls back to that instance: the next hash loads a fresh module instead of reusing an allocator in an unknown state.
