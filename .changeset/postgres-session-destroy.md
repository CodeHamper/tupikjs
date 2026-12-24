---
'@tupik/postgres': minor
---

`PgSessionStore` has `destroy`: a logout also ends the session when another request rotated it meanwhile. It takes effect
with the version of `@tupik/middleware` that calls the new method. The table does not change.
