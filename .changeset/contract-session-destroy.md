---
'@tupik/testing': minor
---

`sessionStoreContract` covers the optional `destroy(key, record)` of a session store: it ends the session also under the
key it was rotated to, next to a concurrent rotation too, and no other session of the user. A store without `destroy`
passes as before.
