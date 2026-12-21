---
'@tupik/middleware': minor
---

Sessions destroyed by another request no longer come back. A request that loaded a session before a logout or a `revokeAll()` used to rewrite the record when it ended (sliding renewal), when it called `update()`, or when it called `rotate()`. Those writes now only replace a record that still exists, so the logout wins.

- `update()` on a destroyed session drops the write and clears the cookie; `rotate()` issues no new session in that case.
- `SessionStore` gets an optional `touch(key, record)` method: it replaces a live record and returns `true`, or returns `false` and writes nothing. `MemorySessionStore` and `D1SessionStore` implement it atomically (D1 as one conditional `UPDATE`); `KVSessionStore` reads then writes, because KV has no compare-and-set. Stores without `touch` keep working: the middleware falls back to `get` then `set`.
