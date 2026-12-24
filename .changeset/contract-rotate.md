---
'@tupik/testing': minor
---

`sessionStoreContract` covers the optional `rotate(key, newKey)` of a session store: the record moves with its user and
its expiry, a concurrent `touch` moves along or is refused, one of two rotations wins, and `deleteByUser` leaves no
session behind. A store without `rotate` passes as before.
