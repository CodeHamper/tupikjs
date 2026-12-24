---
'@tupik/middleware': patch
---

`session`: `rotate()` is one atomic step in `MemorySessionStore` and `D1SessionStore`. It took several store calls, so an
`update()` or a `revokeAll()` that landed between them could be lost, and two rotations at once left two sessions.

`SessionStore` has a new optional method for it, `rotate(key, newKey)`: it moves the live record and returns it, or
returns `undefined` when there is none. A store without it (`KVSessionStore`, or one of your own) works as before. The
table of `D1SessionStore` does not change.
