# @tupik/schema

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

- 9558b88: The documentation says where response shaping applies: objects a handler returns and `ctx.json`. `new Response`,
  `Response.json`, `ctx.text`, `ctx.html`, `ctx.stream`, a returned string and the `details` of an `HttpError` are sent
  as they are, `secret` fields included, and `pii` and `health` fields are never cut. The behaviour is the same as
  before; the message of the `dev` error for a returned secret field is shorter.
- Updated dependencies [9558b88]
  - @tupik/core@1.14.0

## 1.13.0

### Patch Changes

- ac324a1: READMEs checked against the code. The usage examples of `@tupik/core`, `@tupik/middleware`, `@tupik/node`, `@tupik/uws`
  and `@tupik/testing` compile in strict mode. New in the text: every `createApp` option, the timeouts and retries of
  `@tupik/client`, `create-tupik --example`, and how npm, pnpm and bun pass flags to `create-tupik`. The rule links that
  `tupik-lint` writes in SARIF (`helpUri`) now reach the section of the rule. No code changed.
- Updated dependencies [ac324a1]
  - @tupik/core@1.13.0

## 1.12.1

### Patch Changes

- @tupik/core@1.12.1

## 1.12.0

### Patch Changes

- @tupik/core@1.12.0

## 1.11.0

### Minor Changes

- ffc0d09: `createApp({ errorFormat: 'problem' })` answers every engine error as RFC 9457 `application/problem+json` with `{ status, title, code }`: unknown route (404), wrong method (405), body limit (413), media type (415), invalid JSON, malformed parameter, `HttpError` and 500. The Node and uWebSockets.js drivers and the middleware that answered `{ code, message }` (`rateLimit`, `jwt`, `csrf`) follow the same option. The default stays `{ code, message }`.
  
  Validation errors now carry `code: 'VALIDATION_ERROR'`. The problem `type` URIs of validation and of the middleware point to `tupik.org`, the project site, instead of `tupik.dev`; a client that compares `type` must use the new value, or `code`.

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

### Minor Changes

- 3f58c65: Schema builders, opt-in at `@tupik/schema/builders`: a project can declare its schemas with no validator library.
  The main module is unchanged and still bundles no validator.
  
  - Constructors: `object`, `string`, `number`, `boolean`, `enum`, `literal`, `array`, `record` and `union`.
    Constraints are an options object: `min`, `max`, `pattern` and `format: 'email' | 'url' | 'date' | 'date-time'`
    on strings; `min`, `max`, `int` and `coerce` on numbers; `coerce` on booleans (form values, a missing field is
    `false`); `min` and `max` on arrays.
  - Modifiers: `.optional()`, `.nullable()`, `.default(value)`, `.secret()` and `.pii()` (the data classes of
    `classify`), and `check: (value) => string | undefined` as an option or as `.check(fn)`.
  - `Infer<typeof schema>` gives the output type.
  - Every node is a synchronous Standard Schema v1 (vendor `tupik`) that exposes its JSON Schema
    (`~standard.jsonSchema`) and its structure, so response stripping, `classify(schema, { email: 'pii' })` and
    `@tupik/openapi` need no converter.
  - A field may be any synchronous Standard Schema, so a Zod schema with a transform can live inside an `object`.
    There is no `.extend()`: spread `schema.entries`.
  - Not included, on purpose: `transform`, `pipe`, asynchronous `refine`, `discriminatedUnion`, `lazy`, `tuple`,
    `intersection`, `brand` and message translation.
  
  `create-tupik`: the four Pages themes (`--template pages`) declare frontmatter, props and form inputs with the
  builders. A generated site depends on `@tupik/schema` and no longer on `zod`. The API templates did not change.

### Patch Changes

- @tupik/core@1.6.0

## 1.5.7

### Patch Changes

- @tupik/core@1.5.7

## 1.5.6

### Patch Changes

- Updated dependencies [60c22c6]
  - @tupik/core@1.5.6

## 1.5.5

### Patch Changes

- Updated dependencies [d114484]
  - @tupik/core@1.5.5

## 1.5.4

### Patch Changes

- 7320ac6: Treat a Standard Schema result with an empty `issues` array as a failure. `validateSchema` now reports one generic `is invalid` issue and `validateRoute` fails, instead of returning the raw unvalidated value.
  
  `fromAjv` only accepts a result of exactly `true`. An async Ajv validator (compiled from an `$async` schema) returns a Promise, which used to accept every input; it now throws a clear error.
  
  `compileSerializer` honors `toJSON` on object and array values by handing them to `JSON.stringify`.
  
  `compileSerializer` reads only own enumerable properties, so inherited properties are no longer serialized.
  
  `compileSerializer` no longer emits `null` for a value that does not match its shape (a `null` shape with a defined value, a string under an array or object shape and so on); it falls back to `JSON.stringify` like the scalar shapes.
  
  `toProblemDetails` and `problemResponse` replace a status outside 400 to 599 with 400, so `problemResponse` no longer throws a RangeError or answers a problem with a success code.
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

- 26eb247: Second review, batch 1 (core, schema, middleware, Hono):
  
  - `@tupik/core`: data classes reach dictionaries: Zod `record`, `map`, `set`, `catchall` and `pipe`, Valibot `record`, `map`, `set`, `pipe` and `lazy`, JSON Schema `additionalProperties` and `patternProperties`. A secret under a dictionary is removed from the response (`settings.*.token`). New `app.matches(request)`: true when a route answers the method and path. A refused `register` (duplicate route) registers nothing from that call. `Partitioned` cookies also require `SameSite=None` and `Path=/`, as CHIPS asks. A relative request URL routes by its path, and a `?` after `#` is no query.
  - `@tupik/schema`: a composite shape (array, object) omits an `undefined` property, as `JSON.stringify` does, instead of sending `null`.
  - `@tupik/middleware`: `MemoryStore` at its `maxEntries` answers a new key 429 instead of evicting a live key. `rateLimit` rejects a non-finite `windowMs` or `limit`. Numeric options (`cors.maxAge`, `compress.threshold`, `jwt.clockToleranceSec`, `signJwt.expiresInSec`, `idempotency`, `webhookSignature`, `captcha.timeoutMs`, `MemoryStore.sweepIntervalMs`) throw at creation when `NaN` or `Infinity`. `Vary: *` absorbs other names. `logger` logs an `HttpError`'s status.
  - `@tupik/hono`: `fallthrough` no longer replaces the app's `notFound`. Unmatched requests (no path, or a method the path does not declare) go to the next Hono handler whatever the registration order, using `app.matches`.
- 26eb247: Review fixes in the core. An `onSend` hook that throws now reaches `onError` and answers 500 (or the `onError` response) instead of rejecting `app.fetch`. An `onRequest` hook that answers early releases the unread body clone. A `HEAD` response cancels the streamed body it drops. Data-class walks follow schemas up to 256 levels (was 32, which silently skipped secret fields deeper down); a deeper schema is refused at registration. `pathnameOf` ignores a `/` inside the query. `isJsonContentType` matches the media type only, case-insensitively. Context `set-cookie` headers are not duplicated. `serializeCookie` refuses `partitioned` without `secure`. The schema serializer omits `undefined` under a `null` shape and does not encode arrays as objects.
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

## 1.0.0

### Major Changes

- First stable release, published on npm together with every `@tupik/*` package and `create-tupik`. The changes since 0.2.1 are summarized in the [root changelog](https://github.com/CodeHamper/tupikjs/blob/main/CHANGELOG.md#100-2026-12-02).

## 0.2.1

### Patch Changes

- @tupik/core@0.2.1

## 0.2.0

### Patch Changes

- 29c40e1: Every package now ships a README, its own MIT `LICENSE` file and npm metadata (`description`, `keywords`, `homepage`, `repository` with `directory`, `bugs`). `create-tupik` no longer declares an `exports` entry: it is a CLI-only package (`bin`), and importing it used to execute the CLI.
- Updated dependencies [79660a8]
- Updated dependencies [40b0a71]
- Updated dependencies [29c40e1]
- Updated dependencies [a1417fa]
  - @tupik/core@0.2.0
