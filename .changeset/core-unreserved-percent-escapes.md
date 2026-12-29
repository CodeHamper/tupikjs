---
'@tupik/core': patch
---

Route matching treats percent-escapes of unreserved characters (`A-Z a-z 0-9 - . _ ~`) as the literal character
(RFC 3986 §6.2.2.2): `GET /res%75mo` matches `/resumo`, in static segments and in params, and `fetch`, `matches` and
the `Allow` header of 405/OPTIONS see the same path. Every other escape stays encoded: `%2F` never becomes a segment
boundary, `%20` and UTF-8 params decode as before, and malformed escapes stay malformed (no new escape is formed from a
decoded digit). Paths without `%` are handled exactly as before.
