---
'@tupik/pages': minor
---

`withStatic` (`@tupik/pages/node`) now answers the static files with the security headers of the static build and
with validators.

- Every file carries the headers of `_headers`, the file the static build writes: the same list as the `headers`
  option of `createPages`. Before, the prerendered HTML served by Node had none of them. The new `headers` option
  replaces that list for `withStatic` (`{}` sends none); it is validated when the server is created.
- Each file has a strong `ETag` (SHA-256 of its bytes, cached by path, size and modification time). A `GET` or `HEAD`
  whose `If-None-Match` matches it, by a list, a weak tag or `*`, gets `304 Not Modified` with no body, and the 304 keeps
  `ETag`, `Cache-Control`, `Vary` and the security headers.

Responses that the app renders are not changed. The cache rules and the path checks are the same as before.
