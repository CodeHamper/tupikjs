---
'@tupik/core': patch
---

`ctx.json`, `ctx.text`, `ctx.html` and `ctx.stream` after `ctx.status(204)`, `205` or `304` now answer that status with
no body and no `content-type` of their own, keeping the headers set with `ctx.header`, instead of throwing and ending
in a 500. A stream passed to `ctx.stream` with such a status is cancelled. A request URL whose path still holds `.` or
`..` segments (a driver's `RequestLike` that skipped the URL parser, `%2E` included) is resolved as `Request.url`
resolves it before matching, so no `.` or `..` segment reaches a parameter or a wildcard. The docs now state which
routes get the early 401 of `accessFirst` and that a refused `ctx.redirect` target never sets `Location`.
