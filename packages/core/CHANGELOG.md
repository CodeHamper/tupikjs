# @tupik/core

## 1.25.5

No changes in this release.

## 1.25.4

No changes in this release.

## 1.25.3

No changes in this release.

## 1.25.2

No changes in this release.

## 1.25.1

### Patch Changes

- a94d29b: `ctx.json(undefined)` (and any value `JSON.stringify` leaves undefined, such as a symbol or a function) now sends an empty body with `content-type: application/json; charset=utf-8`, through the same path as other JSON bodies: an explicit content type and the headers set on the context still apply, and drivers that accept light responses get one. Before, the response went out without a content type. 204, 205 and 304 still carry no body and no content type.

## 1.25.0

No changes in this release.

## 1.24.12

No changes in this release.

## 1.24.11

### Patch Changes

- 0fb08e5: A driver's `RequestLike` with an absolute URL whose path holds a `\` (`http://h/files/x\..\b`) is now resolved as
  `Request.url` resolves it before matching: `\` separates segments like `/`, and the `.` and `..` segments it forms are
  resolved, so a wildcard no longer receives `x\..\b`. `%2F`, `%5C` and `%00` stay encoded in parameters as before.
  `decodeParam` is marked deprecated: the router does not use it, and it decodes the separators that `ctx.params` keeps
  encoded. It is still exported.

## 1.24.10

### Patch Changes

- 7b748ec: `ctx.json`, `ctx.text`, `ctx.html` and `ctx.stream` after `ctx.status(204)`, `205` or `304` now answer that status with
  no body and no `content-type` of their own, keeping the headers set with `ctx.header`, instead of throwing and ending
  in a 500. A stream passed to `ctx.stream` with such a status is cancelled. A request URL whose path still holds `.` or
  `..` segments (a driver's `RequestLike` that skipped the URL parser, `%2E` included) is resolved as `Request.url`
  resolves it before matching, so no `.` or `..` segment reaches a parameter or a wildcard. The docs now state which
  routes get the early 401 of `accessFirst` and that a refused `ctx.redirect` target never sets `Location`.

## 1.24.9

### Patch Changes

- 338a4d8: Route matching treats percent-escapes of unreserved characters (`A-Z a-z 0-9 - . _ ~`) as the literal character
  (RFC 3986 §6.2.2.2): `GET /res%75mo` matches `/resumo`, in static segments and in params, and `fetch`, `matches` and
  the `Allow` header of 405/OPTIONS see the same path. Every other escape stays encoded: `%2F` never becomes a segment
  boundary, `%20` and UTF-8 params decode as before, and malformed escapes stay malformed (no new escape is formed from a
  decoded digit). Paths without `%` are handled exactly as before.

## 1.24.8

No changes in this release.

## 1.24.7

No changes in this release.

## 1.24.6

### Patch Changes

- 3ce83d2: Log the request path as a separate argument to `console.error` so a pathname containing printf specifiers (`%d`, `%c`, `%s`, `%o`) is no longer interpreted as a format string and cannot corrupt or drop the error message and stack.

## 1.24.5

No changes in this release.

## 1.24.4

No changes in this release.

## 1.24.3

No changes in this release.

## 1.24.2

No changes in this release.

## 1.24.1

No changes in this release.

## 1.24.0

No changes in this release.

## 1.23.1

No changes in this release.

## 1.23.0

No changes in this release.

## 1.22.3

No changes in this release.

## 1.22.2

No changes in this release.

## 1.22.1

No changes in this release.

## 1.22.0

No changes in this release.

## 1.21.0

### Minor Changes

- c5fbe39: `createApp({ accessFirst: true })` decides the 401 of a route that needs a principal before its body is read and its input validated. An anonymous request with an invalid body gets 401 instead of 400, and the body is not parsed. `check` and `owner` still run after validation. The default is unchanged.

## 1.20.0

### Minor Changes

- bc90904: `ctx.json(data, contentType)` sends the JSON with that `content-type` instead of `application/json; charset=utf-8`. The
  response is shaped as before, and only that response changes.
- bc90904: New `createApp({ onRefusal })`: a hook that answers the requests validation (400) and `access` (401, 403, 404) refuse, for
  an app whose clients already expect another error format. It receives an `HttpError` with the `status`, `code` and
  `message` of the refusal, and the validation issues in `details`. Without it, or when it returns nothing, the answer is
  the same `application/problem+json` as before. Middleware sees the status of the translated answer after `await next()`,
  and `onError` hooks still do not receive refusals.
- bc90904: A route may set its own `bodyLimit`, higher or lower than the one of `createApp`, which stays the limit of the other
  routes. `serve` of `@tupik/node` and `@tupik/uws` has a limit for every body (1 MiB by default): a higher route limit needs
  `serve(app, { bodyLimit })` at least as high.

## 1.19.0

No changes in this release.

## 1.18.1

No changes in this release.

## 1.18.0

### Patch Changes

- 6b1debb: Registering a route refuses `__proto__` as the name of a parameter (`/:__proto__`) or of a wildcard (`/*__proto__`), with
  an error that names the route. Before, the route was accepted and the value never reached `ctx.params`. Every other name
  works as before, and request paths are not affected.

## 1.17.0

No changes in this release.

## 1.16.0

### Patch Changes

- 5d43ef6: Requests with a body are answered faster on `@tupik/node` and `@tupik/uws`. The engine reads a JSON body straight from
  the server into one buffer, and the web stream and the `Headers` of the request are only created when a handler, a hook
  or a middleware asks for them. `ctx.req.body`, `text()`, `json()`, `clone()`, the body limits and the 413, 415 and 499
  answers work as before.
  
  `new NodeRequest(...)` of `@tupik/node` also takes a `BodySource` (`{ open(), read(limit) }`) as its body, for servers
  that have the bytes and not a stream.

## 1.15.0

### Patch Changes

- d1e30cf: A path-only request target, as Bun passes it when the request has no usable `Host` header, is routed by its path.
  A leading `//` is no longer read as an authority, so `//secret` no longer reaches the route `/secret`, and a `://`
  in the query no longer moves the path. Request bodies read by the engine keep their memory near the body size: a body
  sent in very small transfer chunks used to keep one object per chunk until the limit was checked, which could use
  hundreds of megabytes for a body within the limit.
- d1e30cf: A route that the router refuses for its own pattern (a repeated parameter, or a parameter or wildcard name that is not
  valid) no longer leaves its first segments in the tree. After `/:a/:a` was refused, registering `/:b` threw a conflict
  with a route that did not exist.

## 1.14.0

### Patch Changes

- 9558b88: The documentation says where response shaping applies: objects a handler returns and `ctx.json`. `new Response`,
  `Response.json`, `ctx.text`, `ctx.html`, `ctx.stream`, a returned string and the `details` of an `HttpError` are sent
  as they are, `secret` fields included, and `pii` and `health` fields are never cut. The behaviour is the same as
  before; the message of the `dev` error for a returned secret field is shorter.

## 1.13.0

### Patch Changes

- ac324a1: READMEs checked against the code. The usage examples of `@tupik/core`, `@tupik/middleware`, `@tupik/node`, `@tupik/uws`
  and `@tupik/testing` compile in strict mode. New in the text: every `createApp` option, the timeouts and retries of
  `@tupik/client`, `create-tupik --example`, and how npm, pnpm and bun pass flags to `create-tupik`. The rule links that
  `tupik-lint` writes in SARIF (`helpUri`) now reach the section of the rule. No code changed.

## 1.12.1

No changes in this release.

## 1.12.0

No changes in this release.

## 1.11.0

### Minor Changes

- ffc0d09: `createApp({ errorFormat: 'problem' })` answers every engine error as RFC 9457 `application/problem+json` with `{ status, title, code }`: unknown route (404), wrong method (405), body limit (413), media type (415), invalid JSON, malformed parameter, `HttpError` and 500. The Node and uWebSockets.js drivers and the middleware that answered `{ code, message }` (`rateLimit`, `jwt`, `csrf`) follow the same option. The default stays `{ code, message }`.
  
  Validation errors now carry `code: 'VALIDATION_ERROR'`. The problem `type` URIs of validation and of the middleware point to `tupik.org`, the project site, instead of `tupik.dev`; a client that compares `type` must use the new value, or `code`.
- ffc0d09: `createApp({ middlewareFirst: true })` runs the app middleware (`app.use`) before the engine decodes path parameters, reads the body and validates the input, so a request refused with 400, 413 or 415 passes through CORS, logging and rate limiting. Off by default: without it nothing changes, and such a request still runs no middleware.
- ffc0d09: `RouteMeta.unshaped` lists the declared response statuses whose schema exposes no field list (a Standard Schema without `jsonSchema`, `schemaConverter` or `classify(..., { fields })`): undeclared fields are sent there. With `createApp({ dev: true })` the app warns about them at registration, and about a success status that has no response schema when a handler first answers it. `compileResponseShaper` accepts `onUnshaped`.
- ffc0d09: `serve()` runs the app's lifecycle hooks. It waits for `app.start()` (`onStartup`) before it listens, and on `SIGTERM`/`SIGINT` calls `app.stop()` (`onShutdown`) once the requests in flight are done, also in the workers of a cluster. If a startup hook fails the server does not listen and emits `'error'`, which ends the process when nobody listens for it. An app without `onStartup` hooks listens at once, as before. If you call `app.start()` or `app.stop()` yourself, the hooks still run once.
  
  `app.start()` shares one run between concurrent calls and can be retried after a failure. `app.stop()` runs every hook even when one fails: a single failure rejects as it is, several as an `AggregateError`. New: `app.hasStartup`.

### Patch Changes

- ffc0d09: Secret fields are removed from what is serialized, not only from the object the handler returned. A value with `toJSON` (an ORM entity, a class) or whose secret field is a getter over data stored under another name (`_doc.passwordHash`, `_hash`) could send the field, and in some cases the log said it had been removed. Now `toJSON` is resolved first and the data behind a getter is removed by name and by value, in `strip`, `validate` and `off`, for statuses with or without a schema, and inside lists and records. If a route of yours returned such an object with a `secret` field, consider the values exposed.
  
  After the engine read a JSON body, a stream taken from `ctx.req.body` before `ctx.req.text()` now throws when read, like a native `Request`, instead of ending empty.

## 1.10.0

No changes in this release.

## 1.9.0

No changes in this release.

## 1.8.0

No changes in this release.

## 1.7.0

No changes in this release.

## 1.6.0

No changes in this release.

## 1.5.7

No changes in this release.

## 1.5.6

### Patch Changes

- 60c22c6: `onError` hooks always receive an `Error`: a thrown string, object or `null` arrives wrapped, with the value in `error.cause` and a message that names only its `typeof` (`thrown string`), so logging the message never prints the value.

## 1.5.5

### Patch Changes

- d114484: `@tupik/core`: `new HttpError` rejects a status that is not an integer from 200 to 599 (or is 204, 205 or 304) with a `RangeError`, and `readLimitedBytes` is now exported as public API (reads a body stream up to a byte limit, throwing `HttpError` 413 above it). `@tupik/mcp` reads its request body with the core helper instead of a private copy.

## 1.5.4

### Patch Changes

- 6a0383f: An `HttpError` whose status a JSON response cannot carry (outside 200 to 599, or 204, 205, 304) now answers a logged 500 through the `onError` hooks instead of rejecting `app.fetch`.
  
  Path params keep `%2F`, `%5C` and `%00` encoded in single params as well as in the wildcard, so an encoded slash, backslash or NUL can no longer turn a param into a path traversal.
  
  After validation, `ctx.headers` and `ctx.query` hold the validated values merged over the raw record, so middleware and hooks still read undeclared keys such as `authorization`.
  
  A Standard Schema result with an empty `issues` array is a validation failure (400), never a success with the raw value.
  
  A response status without a schema no longer leaks `secret` fields: the secret fields of every schema of the route are removed from it.
  
  An `onError` hook that throws is now logged (it used to be swallowed). A registered hook still owns the error log, as `@tupik/pages` relies on to log only the error name and message.
  
  A non-numeric `content-length` is treated as absent, so the JSON body is read with the streaming size cap.
  
  Failure responses no longer inherit `set-cookie` or the headers that describe a body (`content-encoding`, `content-length`...) set on the context before the error.
  
  `__Host-` and `__Secure-` cookie prefix rules are checked case-insensitively, like browsers do.
  
  Documented: `bodyLimit` covers JSON bodies only, `ctx.redirect` accepts any external http(s) URL (open redirect risk with user input), and the default error log prints the concrete path.

## 1.5.3

No changes in this release.

## 1.5.2

No changes in this release.

## 1.5.1

No changes in this release.

## 1.5.0

### Minor Changes

- 26eb247: Second review, batch 1 (core, schema, middleware, Hono):
  
  - `@tupik/core`: data classes reach dictionaries: Zod `record`, `map`, `set`, `catchall` and `pipe`, Valibot `record`, `map`, `set`, `pipe` and `lazy`, JSON Schema `additionalProperties` and `patternProperties`. A secret under a dictionary is removed from the response (`settings.*.token`). New `app.matches(request)`: true when a route answers the method and path. A refused `register` (duplicate route) registers nothing from that call. `Partitioned` cookies also require `SameSite=None` and `Path=/`, as CHIPS asks. A relative request URL routes by its path, and a `?` after `#` is no query.
  - `@tupik/schema`: a composite shape (array, object) omits an `undefined` property, as `JSON.stringify` does, instead of sending `null`.
  - `@tupik/middleware`: `MemoryStore` at its `maxEntries` answers a new key 429 instead of evicting a live key. `rateLimit` rejects a non-finite `windowMs` or `limit`. Numeric options (`cors.maxAge`, `compress.threshold`, `jwt.clockToleranceSec`, `signJwt.expiresInSec`, `idempotency`, `webhookSignature`, `captcha.timeoutMs`, `MemoryStore.sweepIntervalMs`) throw at creation when `NaN` or `Infinity`. `Vary: *` absorbs other names. `logger` logs an `HttpError`'s status.
  - `@tupik/hono`: `fallthrough` no longer replaces the app's `notFound`. Unmatched requests (no path, or a method the path does not declare) go to the next Hono handler whatever the registration order, using `app.matches`.
- 26eb247: Export `compileResponseShaper` (with the `ResponseShaper` and `ShaperOptions` types), so packages built on the core, such as `@tupik/pages`, cut page props with the same rules as API responses: undeclared fields dropped and `secret` fields never sent.
  
  Fix: an object with `toJSON` (an ORM entity, a class instance) in a response is now cut by what `toJSON` returns. Before, it was kept whole, so undeclared fields its `toJSON` added were sent; a primitive result such as a Date's ISO string is unchanged.
- 26eb247: `parseCookies` returns a record without a prototype: `cookies.constructor` and other inherited names are `undefined`, and `__proto__` is an ordinary cookie name.
  
  New `@tupik/lint` rule `tupik/no-dynamic-key-write` (warn): flags `obj[key] = value` with a key taken from the request (body, query, params, headers, cookies, their copies and loops over them) and `Object.assign` or deep merge helpers with request data as a source, which allow prototype pollution through `__proto__`.

### Patch Changes

- 26eb247: Faster request path: `ctx.query` reads the text between `?` and `#` with `URLSearchParams` instead of building a `URL` (about half the cost, same decoding, and it now also works for a relative request URL), and the method is only uppercased when it is not already `GET`, `POST`, `PUT` or `DELETE`.
- 26eb247: Review fixes in the core. An `onSend` hook that throws now reaches `onError` and answers 500 (or the `onError` response) instead of rejecting `app.fetch`. An `onRequest` hook that answers early releases the unread body clone. A `HEAD` response cancels the streamed body it drops. Data-class walks follow schemas up to 256 levels (was 32, which silently skipped secret fields deeper down); a deeper schema is refused at registration. `pathnameOf` ignores a `/` inside the query. `isJsonContentType` matches the media type only, case-insensitively. Context `set-cookie` headers are not duplicated. `serializeCookie` refuses `partitioned` without `secure`. The schema serializer omits `undefined` under a `null` shape and does not encode arrays as objects.

## 1.4.1

### Patch Changes

- 42bea6e: JSON bodies on `@tupik/node` and `@tupik/uws` are read once instead of through a tee: `NodeRequest` implements the
  engine's read-once hook and keeps the bytes for later `text()`, `json()`, `body` and `clone()`. Measured with
  autocannon (64 connections) on a validated JSON POST: `@tupik/uws` went from about 15k to 24k requests per second,
  `@tupik/node` from about 10k to 13k.

## 1.4.0

### Minor Changes

- 55211e9: New `edgeCache` middleware: the Workers Cache API (`caches.default`) for public reads, decided by what each route
  declares. Only `GET`s of `access: 'public'` routes without authentication and without `pii`, `health` or `secret`
  response fields, from requests without `authorization` or `cookie`, are served from or stored in the cache; 200s are
  stored with `s-maxage` through `waitUntil` and a hit answers with the app's own `cache-control`.
  `@tupik/core` exports `getRouteMeta(ctx)`, the matched route's meta for middleware.
  `@tupik/edge` documents D1 read replicas (Sessions API) and Smart Placement.

## 1.3.0

### Patch Changes

- 83882d9: JSON bodies of native requests (Cloudflare Workers, Deno, Bun) are read once instead of through a tee, with the
  runtime's own reader when the length is declared, and `ctx.req` stays readable from the same bytes (`text`,
  `json`, `arrayBuffer`, `bytes`, `blob`, `body`, `clone`). Measured on local workerd: a validated JSON POST went
  from about 93 to 62 µs per request.

## 1.2.1

## 1.2.0

### Patch Changes

- Cheaper type checking for typed apps and clients, same inferred types. With 500 routes whose handlers return object
  literals (`node benchmarks/types/run.mjs --handler object`) the check drops from 120,515 to 101,500 instantiations,
  and every further typed client call costs about 2.5k instead of 6k to 15k.

  - `@tupik/core`: a handler that returns a plain object literal gets its output type from one check instead of
    `Awaited` plus the `Response`/`void` tests; every other result (promises, `Response`, `void`, `never`, `any`,
    interfaces) still takes the general rule.
  - `@tupik/client`: `AppRoutes` reads `~routes` by indexed access instead of `infer` (one walk of the route union
    less), and each typed method looks paths up in a map built from that method's routes only, so a call no longer
    walks the routes of every method. `MethodRoutes` and `TypedClient` keep their types.

  `@tupik/core`'s published JavaScript no longer carries source comments (they stay in the `.d.ts`), which takes the
  bundle from 18,311 to 16,647 B gzip. The code itself is unchanged.

## 1.1.0

## 1.0.0

### Major Changes

- First stable release, published on npm together with every `@tupik/*` package and `create-tupik`. The changes since 0.2.1 are summarized in the [root changelog](https://github.com/CodeHamper/tupikjs/blob/main/CHANGELOG.md#100-2026-12-02).

## 0.2.1

## 0.2.0

### Minor Changes

- 79660a8: OpenAPI now emits one response per declared status and ships a `tupik-contract` CLI (`./cli` export) to snapshot and diff the route contract.
  Testing adds `expectValid`, `expectProblem`, `expectContract` and `expectType` assertions.
  Core adds the `InferSchemaOutput` type and a variadic `register(a, b, ...)` that registers several modules in one call.
- 40b0a71: `ModuleBuilder` verbs (`get`/`post`/`put`/`delete`/`patch`/`head`/`options`/`route`) read the module's accumulated route union through an inferred `this` parameter instead of the class type parameter, so N verbs chained on one module stay linear in type-checking cost when handlers return object literals (500 routes, app-only: 283,667 → 26,287 instantiations; `ctx.json` handlers 81,206 → 32,496). Runtime behaviour is unchanged; route typing is unchanged for calls without explicit type arguments (handler outputs and the typed client's `data` infer exactly as before).

  Passing explicit type arguments to a verb on a module that already carries routes is now a compile error (TS2684), because the receiver's union is read from `this` and a type-argument list cannot supply it:

  ```ts
  createModule("/api")
    .get("/a", { handler: () => ({ a: 1 }) })
    .get<"/b">("/b", { handler: () => ({ b: 2 }) }); // TS2684: this context is not assignable
  ```

  Workaround: call the verb without type arguments (inference is exact in the normal case), or annotate the receiver/handler at its declaration instead of the call site. Before this change the explicit form compiled and kept the union.

- a1417fa: `TupikApp.register` reads the accumulated route union through an inferred `this` parameter instead of the class type parameter, so chained `register(...)` calls stay linear in type-checking cost when handlers return object literals (500 routes: 286,069 → 34,204 instantiations app-side; `ctx.json` handlers 43,774 → 41,409). Runtime behaviour is unchanged; route typing is unchanged for calls without explicit type arguments.

  Passing explicit type arguments to `register` on an app that already carries routes is now a compile error (TS2684), because the receiver's union is read from `this`:

  ```ts
  createApp()
    .register(createModule("/a").get("/", { handler: () => "a" }))
    .register<RoutesOfB, "/b">(b); // TS2684: this context is not assignable
  ```

  Workaround: call `register` without type arguments (inference is exact in the normal case), or declare the module's types where the module is created (`createModule<Deps, '/b'>('/b')` / an annotated module variable) instead of at the `register` call. Before this change the explicit form compiled and kept the union.

### Patch Changes

- 29c40e1: Every package now ships a README, its own MIT `LICENSE` file and npm metadata (`description`, `keywords`, `homepage`, `repository` with `directory`, `bugs`). `create-tupik` no longer declares an `exports` entry: it is a CLI-only package (`bin`), and importing it used to execute the CLI.
