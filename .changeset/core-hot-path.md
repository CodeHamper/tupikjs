---
'@tupik/core': patch
---

Faster request path: `ctx.query` reads the text between `?` and `#` with `URLSearchParams` instead of building a `URL` (about half the cost, same decoding, and it now also works for a relative request URL), and the method is only uppercased when it is not already `GET`, `POST`, `PUT` or `DELETE`.
