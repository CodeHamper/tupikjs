# @tupik/hono

## 1.25.5

### Patch Changes

- @tupik/core@1.25.5

## 1.25.4

### Patch Changes

- @tupik/core@1.25.4

## 1.25.3

### Patch Changes

- @tupik/core@1.25.3

## 1.25.2

### Patch Changes

- @tupik/core@1.25.2

## 1.25.1

### Patch Changes

- Updated dependencies [a94d29b]
  - @tupik/core@1.25.1

## 1.25.0

### Patch Changes

- @tupik/core@1.25.0

## 1.24.12

### Patch Changes

- @tupik/core@1.24.12

## 1.24.11

### Patch Changes

- Updated dependencies [0fb08e5]
  - @tupik/core@1.24.11

## 1.24.10

### Patch Changes

- Updated dependencies [7b748ec]
  - @tupik/core@1.24.10

## 1.24.9

### Patch Changes

- Updated dependencies [338a4d8]
  - @tupik/core@1.24.9

## 1.24.8

### Patch Changes

- @tupik/core@1.24.8

## 1.24.7

### Patch Changes

- @tupik/core@1.24.7

## 1.24.6

### Patch Changes

- Updated dependencies [3ce83d2]
  - @tupik/core@1.24.6

## 1.24.5

### Patch Changes

- @tupik/core@1.24.5

## 1.24.4

### Patch Changes

- @tupik/core@1.24.4

## 1.24.3

### Patch Changes

- @tupik/core@1.24.3

## 1.24.2

### Patch Changes

- @tupik/core@1.24.2

## 1.24.1

### Patch Changes

- @tupik/core@1.24.1

## 1.24.0

### Patch Changes

- @tupik/core@1.24.0

## 1.23.1

### Patch Changes

- @tupik/core@1.23.1

## 1.23.0

### Patch Changes

- @tupik/core@1.23.0

## 1.22.3

### Patch Changes

- @tupik/core@1.22.3

## 1.22.2

### Patch Changes

- @tupik/core@1.22.2

## 1.22.1

### Patch Changes

- @tupik/core@1.22.1

## 1.22.0

### Patch Changes

- @tupik/core@1.22.0

## 1.21.0

### Patch Changes

- Updated dependencies [c5fbe39]
  - @tupik/core@1.21.0

## 1.20.0

### Patch Changes

- Updated dependencies [bc90904]
- Updated dependencies [bc90904]
- Updated dependencies [bc90904]
  - @tupik/core@1.20.0

## 1.19.0

### Patch Changes

- @tupik/core@1.19.0

## 1.18.1

### Patch Changes

- @tupik/core@1.18.1

## 1.18.0

### Patch Changes

- Updated dependencies [6b1debb]
  - @tupik/core@1.18.0

## 1.17.0

### Patch Changes

- @tupik/core@1.17.0

## 1.16.0

### Patch Changes

- Updated dependencies [5d43ef6]
  - @tupik/core@1.16.0

## 1.15.0

### Patch Changes

- Updated dependencies [d1e30cf]
- Updated dependencies [d1e30cf]
  - @tupik/core@1.15.0

## 1.14.0

### Patch Changes

- Updated dependencies [9558b88]
  - @tupik/core@1.14.0

## 1.13.0

### Patch Changes

- Updated dependencies [ac324a1]
  - @tupik/core@1.13.0

## 1.12.1

### Patch Changes

- @tupik/core@1.12.1

## 1.12.0

### Patch Changes

- @tupik/core@1.12.0

## 1.11.0

### Patch Changes

- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
  - @tupik/core@1.11.0

## 1.10.0

### Patch Changes

- @tupik/core@1.10.0

## 1.9.0

### Patch Changes

- @tupik/core@1.9.0

## 1.8.0

### Patch Changes

- @tupik/core@1.8.0

## 1.7.0

### Patch Changes

- @tupik/core@1.7.0

## 1.6.0

### Patch Changes

- @tupik/core@1.6.0

## 1.5.7

### Patch Changes

- @tupik/core@1.5.7

## 1.5.6

### Patch Changes

- 60c22c6: The `hono` peer range accepts 5 as well as 4.10+; the adapter tests pass on both.
- Updated dependencies [60c22c6]
  - @tupik/core@1.5.6

## 1.5.5

### Patch Changes

- Updated dependencies [d114484]
  - @tupik/core@1.5.5

## 1.5.4

### Patch Changes

- Updated dependencies [6a0383f]
  - @tupik/core@1.5.4

## 1.5.3

### Patch Changes

- @tupik/core@1.5.3

## 1.5.2

### Patch Changes

- @tupik/core@1.5.2

## 1.5.1

### Patch Changes

- @tupik/core@1.5.1

## 1.5.0

### Patch Changes

- 26eb247: Adapter fixes from the review:
  
  - `@tupik/uws`: a response that fails after its status line is sent closes the connection instead of appending a second response (a 500 or 413 JSON) to the body. Parity with `@tupik/node`.
  - `@tupik/uws`: a request body the handler never reads is drained after the app answers, so `bodyLimit` still answers 413 and keep-alive stays usable.
  - `@tupik/node`: the default `onError` logs the error name only, not its message or stack, matching `@tupik/uws` and `@tupik/edge`.
  - `@tupik/node`: `NodeRequest.formData()` no longer throws on GET and HEAD requests.
  - `@tupik/node`: WebSocket frames that arrive in many reads are joined once per frame instead of on every read.
  - `@tupik/hono`: a mount without `fallthrough` no longer falls through to Hono routes when another mount of the same app enabled it.
- 26eb247: Second review, batch 1 (core, schema, middleware, Hono):
  
  - `@tupik/core`: data classes reach dictionaries: Zod `record`, `map`, `set`, `catchall` and `pipe`, Valibot `record`, `map`, `set`, `pipe` and `lazy`, JSON Schema `additionalProperties` and `patternProperties`. A secret under a dictionary is removed from the response (`settings.*.token`). New `app.matches(request)`: true when a route answers the method and path. A refused `register` (duplicate route) registers nothing from that call. `Partitioned` cookies also require `SameSite=None` and `Path=/`, as CHIPS asks. A relative request URL routes by its path, and a `?` after `#` is no query.
  - `@tupik/schema`: a composite shape (array, object) omits an `undefined` property, as `JSON.stringify` does, instead of sending `null`.
  - `@tupik/middleware`: `MemoryStore` at its `maxEntries` answers a new key 429 instead of evicting a live key. `rateLimit` rejects a non-finite `windowMs` or `limit`. Numeric options (`cors.maxAge`, `compress.threshold`, `jwt.clockToleranceSec`, `signJwt.expiresInSec`, `idempotency`, `webhookSignature`, `captcha.timeoutMs`, `MemoryStore.sweepIntervalMs`) throw at creation when `NaN` or `Infinity`. `Vary: *` absorbs other names. `logger` logs an `HttpError`'s status.
  - `@tupik/hono`: `fallthrough` no longer replaces the app's `notFound`. Unmatched requests (no path, or a method the path does not declare) go to the next Hono handler whatever the registration order, using `app.matches`.
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
  - @tupik/core@1.5.0

## 1.4.1

### Patch Changes

- Updated dependencies [42bea6e]
  - @tupik/core@1.4.1

## 1.4.0

### Patch Changes

- Updated dependencies [55211e9]
  - @tupik/core@1.4.0

## 1.3.0

### Patch Changes

- Updated dependencies [83882d9]
  - @tupik/core@1.3.0

## 1.2.1

### Patch Changes

- @tupik/core@1.2.1

## 1.2.0

### Patch Changes

- Updated dependencies
  - @tupik/core@1.2.0

## 1.1.0

### Patch Changes

- @tupik/core@1.1.0
