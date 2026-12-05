---
'@tupik/core': minor
'@tupik/schema': patch
'@tupik/middleware': patch
'@tupik/hono': patch
---

Second review, batch 1 (core, schema, middleware, Hono):

- `@tupik/core`: data classes reach dictionaries: Zod `record`, `map`, `set`, `catchall` and `pipe`, Valibot `record`, `map`, `set`, `pipe` and `lazy`, JSON Schema `additionalProperties` and `patternProperties`. A secret under a dictionary is removed from the response (`settings.*.token`). New `app.matches(request)`: true when a route answers the method and path. A refused `register` (duplicate route) registers nothing from that call. `Partitioned` cookies also require `SameSite=None` and `Path=/`, as CHIPS asks. A relative request URL routes by its path, and a `?` after `#` is no query.
- `@tupik/schema`: a composite shape (array, object) omits an `undefined` property, as `JSON.stringify` does, instead of sending `null`.
- `@tupik/middleware`: `MemoryStore` at its `maxEntries` answers a new key 429 instead of evicting a live key. `rateLimit` rejects a non-finite `windowMs` or `limit`. Numeric options (`cors.maxAge`, `compress.threshold`, `jwt.clockToleranceSec`, `signJwt.expiresInSec`, `idempotency`, `webhookSignature`, `captcha.timeoutMs`, `MemoryStore.sweepIntervalMs`) throw at creation when `NaN` or `Infinity`. `Vary: *` absorbs other names. `logger` logs an `HttpError`'s status.
- `@tupik/hono`: `fallthrough` no longer replaces the app's `notFound`. Unmatched requests (no path, or a method the path does not declare) go to the next Hono handler whatever the registration order, using `app.matches`.
