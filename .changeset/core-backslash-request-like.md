---
'@tupik/core': patch
---

A driver's `RequestLike` with an absolute URL whose path holds a `\` (`http://h/files/x\..\b`) is now resolved as
`Request.url` resolves it before matching: `\` separates segments like `/`, and the `.` and `..` segments it forms are
resolved, so a wildcard no longer receives `x\..\b`. `%2F`, `%5C` and `%00` stay encoded in parameters as before.
`decodeParam` is marked deprecated: the router does not use it, and it decodes the separators that `ctx.params` keeps
encoded. It is still exported.
