---
'@tupik/middleware': minor
---

Review fixes for the middlewares. Several defaults are now safer; the first three can change what a consumer observes:

- `MemoryStore`: `maxEntries` defaults to 100 000 live keys (LRU eviction). Pass `maxEntries: Infinity` to keep unbounded growth.
- `helmet`: the default CSP adds `base-uri 'none'; form-action 'none'`, and the security headers now also apply to error responses (500, 405, and so on).
- `csrf`: the secret must be at least 32 bytes (UTF-8), the same floor as `jwt`; a shorter one throws at creation.
- `helmet`: `hsts.maxAge` must be a finite number of seconds, 0 or more, or it throws at creation.
- `jwt`: the 401 message is the generic `Invalid token`; the exact reason stays in `verifyJwt`'s result.
- `compress`: already-compressed media and archives (images other than SVG, audio, video, fonts, zip, PDF) are no longer gzipped, even with a declared `content-length`.
- `cors`, `helmet`, `rateLimit`: a network-error response (`Response.error()`, status 0) is returned as is instead of becoming a 500.
- `csrf`: a `cookieName` that names an `Object.prototype` member (for example `constructor`) no longer crashes the request.
