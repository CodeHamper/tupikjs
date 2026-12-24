---
'@tupik/middleware': minor
---

`session`: `destroy()` ends the session also when another request rotated it meanwhile. It deleted only the old id, so
the new one stayed signed in after the logout. `create()` replaces a rotated session the same way.

- `create()` puts a random `lineage` in the record, and updates and rotations keep it. `SessionStore` has a new optional
  method, `destroy(key, record)`, which deletes `key` and the record of the same `userId` and `lineage`. The stores of the
  package have it; the table of `D1SessionStore` does not change.
- Only the old id ends, as before, for a session without `userId`, one created before this version, or a store of your
  own without `destroy`. `KVSessionStore` can miss a rotation that has not reached its location yet.
