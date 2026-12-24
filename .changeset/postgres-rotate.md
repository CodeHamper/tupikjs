---
'@tupik/postgres': patch
---

`PgSessionStore` has `rotate`: `rotate()` of a session is one statement, so it no longer loses an `update()` that another
request made at the same time. It takes effect with the version of `@tupik/middleware` that calls the new method.
