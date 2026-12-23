---
'@tupik/middleware': patch
---

`session`: a sliding renewal no longer undoes an `update()` that another request made while the first one was running.
The renewal wrote back the whole record it had loaded; it now moves only the expiry. `rotate()` had the same problem and
now moves the record as it is in the store.

- `SessionStore` has a new optional method, `extend(key, expiresAt)`: it sets the expiry of a live record, keeps the rest
  and answers whether there was one. It is one atomic step in `MemorySessionStore` and `D1SessionStore`; the table of
  `D1SessionStore` does not change. `KVSessionStore` reads and then writes, because KV has no conditional write.
- A custom store without `extend` keeps working: the middleware reads the current record and writes it back with the new
  expiry, so an `update()` is lost only when it lands between those two calls.
