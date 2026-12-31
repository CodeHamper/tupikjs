# @tupik/middleware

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

- 87f4e76: Docs only: document how `helmet()`'s default Content-Security-Policy interacts with `@tupik/pages`. The default policy blocks the inline `<style>` blocks and inline scripts of the Pages default document; the README and the helmet docs page now show a `contentSecurityPolicy` that adds `INLINE_STYLE_HASHES` to `style-src`, explain `prefetchRules: 'header'` or `'inline-speculation-rules'` for the speculation rules, the hashes `consentGate()` and inline `head.scripts` need, and that `createPages` validates only the CSP in its own `headers` option, not headers a middleware adds at runtime. No runtime change.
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

- a5e7d40: `idempotency()` no longer buffers a whole response to check it against `maxBytes`. The copy it stores is read in
  chunks and reading stops as soon as it passes `maxBytes` (or is skipped when `content-length` is already larger);
  the key is released, nothing is stored, and the client still gets the whole body. Responses within `maxBytes` are
  stored and replayed as before.
  If the response body fails while being read, the key is released and the error still propagates, so a retry runs
  the handler again instead of answering `409` until `pendingTtlMs`.
- @tupik/core@1.24.12

## 1.24.11

### Patch Changes

- 0fb08e5: The `RateLimitStore` contract now states that `increment` must be one atomic step in a store shared by several
  processes: it counts the hit and returns the window with it, the hit that opens a window counts as 1, and concurrent
  hits each get a different count and the same `resetAt`, also at the end of a window. A store built from `get` and a
  later write loses hits and lets more than `limit` requests through. The JSDoc, the README and the docs page say which
  backend primitives fit and point to `rateLimitStoreContract` of `@tupik/testing`.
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

- 8a1b4aa: Strip IPv6 zone identifiers at the first `%` with a linear scan instead of a backtracking regular expression, so long hostile header values cannot stall parsing. The zone is now everything from the first `%` to the end of the value, including a suffix with line breaks; the previous regular expression did not match across line terminators.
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

- 9486dde: An IPv6 address with a dotted IPv4 anywhere but at its end, such as `38.6.71.0::`, is no longer read as an address. `isBlockedIpAddress`
  blocks it, `ipAllow` refuses it in the list, and `clientIp` treats it as an unknown address. `::ffff:127.0.0.1` and the other valid forms
  are read as before.
- @tupik/core@1.23.1

## 1.23.0

### Minor Changes

- d97cb31: Check outbound URLs at run time, and derive one HMAC key per use of a secret.
  
  - `assertPublicHttpsUrl(input, { allowedHosts? })` and `isPublicHttpsUrl` accept only `https:` URLs without a user name or password, and
    refuse `localhost` and IP literals in private, link-local, CGNAT, documentation, multicast and reserved ranges, also in decimal,
    hexadecimal, octal or IPv4-mapped form. IPv6 is accepted only in public global unicast, without 6to4 and Teredo. They do no DNS lookup and do not follow redirects: see the README for what is left to the caller.
  - `isBlockedIpAddress(ip)` checks one address, such as the answer of a DNS lookup.
  - `keyContext` in `signJwt`, `verifyJwt`, `jwt` and `csrf` derives the HMAC key from the secret and a label (HKDF-SHA-256), so one secret in
    two places gives two keys. It is off by default, and tokens already issued keep working; turning it on refuses the ones signed before.
  - `deriveHmacKey(secret, context, hash?)` gives the same kind of key for your own signatures.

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

### Minor Changes

- ebcba03: `session`: `destroy()` ends the session also when another request rotated it meanwhile. It deleted only the old id, so
  the new one stayed signed in after the logout. `create()` replaces a rotated session the same way.
  
  - `create()` puts a random `lineage` in the record, and updates and rotations keep it. `SessionStore` has a new optional
    method, `destroy(key, record)`, which deletes `key` and the record of the same `userId` and `lineage`. The stores of the
    package have it; the table of `D1SessionStore` does not change.
  - Only the old id ends, as before, for a session without `userId`, one created before this version, or a store of your
    own without `destroy`. `KVSessionStore` can miss a rotation that has not reached its location yet.

### Patch Changes

- ebcba03: `idempotency`: a replay no longer carries the `ratelimit` and `ratelimit-*` headers of the first response. Behind
  `rateLimit` it has the current values, because the limiter counts the replay too. Entries stored by an earlier version are
  replayed without them as well.
- @tupik/core@1.19.0

## 1.18.1

### Patch Changes

- @tupik/core@1.18.1

## 1.18.0

### Patch Changes

- 6b1debb: `clientIp()` and `rateLimit({ trust })` only return an IP address. A port after the address (`203.0.113.7:51234`,
  `[2001:db8::1]:443`), as some proxies write it, is dropped: with it, every connection counted as a new client in
  `rateLimit`. An IPv6 zone (`fe80::1%eth0`) is dropped too, and an IPv4-mapped address (`::ffff:198.51.100.1`) gives its
  IPv4, so both forms share one key.
  
  An entry that is not an address (`unknown`, a host name) now gives no IP, like a missing header, and `rateLimit` follows
  `onMissingKey` for it. With the default `onMissingKey: 'allow'` such a request is **no longer counted**; before, it was
  counted under that text. Use `onMissingKey: 'reject'` on login routes.
- Updated dependencies [6b1debb]
  - @tupik/core@1.18.0

## 1.17.0

### Minor Changes

- 008fe0b: `onceInBatch(db, { key, fingerprint, ttlMs, result }, statements)` commits a D1 batch once per idempotency key. The key,
  the result and the statements are one transaction, so a failed statement leaves nothing behind and the key free, and a
  repeat gets `{ replayed: true, result }`. The same key with another fingerprint throws `IdempotencyKeyReusedError`. It
  uses a table of `D1TtlStore`.

### Patch Changes

- 008fe0b: `session`: `rotate()` is one atomic step in `MemorySessionStore` and `D1SessionStore`. It took several store calls, so an
  `update()` or a `revokeAll()` that landed between them could be lost, and two rotations at once left two sessions.
  
  `SessionStore` has a new optional method for it, `rotate(key, newKey)`: it moves the live record and returns it, or
  returns `undefined` when there is none. A store without it (`KVSessionStore`, or one of your own) works as before. The
  table of `D1SessionStore` does not change.
- @tupik/core@1.17.0

## 1.16.0

### Minor Changes

- a628dc5: `D1TtlStore` and `D1SessionStore`: cheaper writes on request, and a purge that stays inside the limits of D1.
  
  - `D1TtlStore.schema(table, { compact: true })` returns a table without rowid and without the index on `expires_at`. An
    idempotent request writes 3 rows in it (claim, response, purge) instead of 6. Use it for values of a few kilobytes at
    most: larger ones are slower to read and write there. The default schema does not change, the store works the same on
    both tables, and the README has the steps to move.
  - `purgeExpired(context?, { batch })` deletes at most `batch` rows per statement (default 1000) and repeats until no
    expired row is left. It was one statement without a limit, which D1 stops after 30 seconds on a large table.

### Patch Changes

- a628dc5: `idempotency` and `webhookSignature`: a store call that wrote the pending entry and then lost its answer (a timeout, a
  dropped connection) no longer blocks the key.
  
  The first `add` is tried again. If the retry is refused, the stored entry says which attempt wrote it: when it is this
  very attempt, the handler runs; otherwise the request is answered as a repeat. When every try fails, the request answers
  `500` without running the handler, and the middleware tries to free the key so that the next attempt does not wait for
  `pendingTtlMs`.
- a628dc5: `session`: a sliding renewal no longer undoes an `update()` that another request made while the first one was running.
  The renewal wrote back the whole record it had loaded; it now moves only the expiry. `rotate()` had the same problem and
  now moves the record as it is in the store.
  
  - `SessionStore` has a new optional method, `extend(key, expiresAt)`: it sets the expiry of a live record, keeps the rest
    and answers whether there was one. It is one atomic step in `MemorySessionStore` and `D1SessionStore`; the table of
    `D1SessionStore` does not change. `KVSessionStore` reads and then writes, because KV has no conditional write.
  - A custom store without `extend` keeps working: the middleware reads the current record and writes it back with the new
    expiry, so an `update()` is lost only when it lands between those two calls.
- a628dc5: `idempotency` and `webhookSignature`: a store that fails after the handler ran no longer turns a success into a `500`.
  
  Before, the client got a `500` for an operation that had taken effect, and its retry got `409` (or `503` for a webhook)
  until `pendingTtlMs`. Now the store call is tried again and, if it still fails, the client gets the response of the
  handler and the error is reported. A failure to release the key no longer hides the error of the handler either.
  
  - New options in both middlewares: `storeRetries` (default 2), `storeRetryDelayMs` (default 50, doubled after each try)
    and `onStoreError(error, { operation })` (default `console.error`).
  - When the store never recovers, the key stays pending: repeats answer `409`/`503` until `pendingTtlMs`, and a repeat
    after that runs the handler again. Nothing in the middleware can prevent that without the store.
- Updated dependencies [5d43ef6]
  - @tupik/core@1.16.0

## 1.15.0

### Patch Changes

- d1e30cf: Signatures are accepted only in the one spelling the signer produces. A JWT or CSRF token whose base64url signature
  has unused bits set in its last character, and a webhook signature or other base64 value with the same kind of
  non-canonical spelling, is refused, so one signature no longer has several accepted forms. A valid token is unchanged.
  The `timeout()` middleware also cancels the body of a response that arrives after its deadline, instead of leaving
  its stream open.
- Updated dependencies [d1e30cf]
- Updated dependencies [d1e30cf]
  - @tupik/core@1.15.0

## 1.14.0

### Patch Changes

- Updated dependencies [9558b88]
  - @tupik/core@1.14.0

## 1.13.0

### Minor Changes

- f93bb44: - `idempotency({ pendingTtlMs })`: how long an unfinished attempt holds its key, apart from how long a response is
    replayed (`ttlMs`). It bounds the `409 IDEMPOTENCY_IN_PROGRESS` that retries get after a process died inside the
    handler. The default is `ttlMs`, as before. Keep it above the longest run of the handler.
  - `TtlStore` has two optional methods, `setIf(key, expected, value, ttlMs)` and `deleteIf(key, expected)`: write or
    delete only over a live value equal to `expected`, in one atomic step. `MemoryTtlStore` and `D1TtlStore` implement
    them; the table of `D1TtlStore` does not change.

### Patch Changes

- f93bb44: `idempotency` and `webhookSignature`: an attempt only finishes the store entry it created. Before, an attempt that
  outlived its entry (a handler longer than the TTL) could delete or replace the entry of the attempt that had taken the
  key over: a third request then ran the handler again, or got the response of another request body. Each pending entry
  now carries a random attempt id, and the entry is written or released only while it still has that id. A late success
  is stored when nobody else took the key. Entries written by earlier versions are still read.
  
  The check is atomic in `MemoryTtlStore` and `D1TtlStore`. `KVTtlStore` and custom stores without the new optional
  methods work unchanged: there the middleware reads and compares before it writes. The README describes what a 409 means
  after a crash and for how long it is answered.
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
- ffc0d09: `idempotency()` makes the missing `principal` visible. Without a `principal`, every caller shares the keys, so a second caller who sends the same key and body gets the first caller's response. That behaviour is unchanged.
  
  - Routes behind an `idempotency()` without `principal` carry the route tag `idempotency-without-principal` (`IDEMPOTENCY_WITHOUT_PRINCIPAL_TAG`), which `tupik audit` can read.
  - New `principal: false` states that sharing keys is deliberate. It removes the tag and the warning below.
  - A request on an authenticated route that reaches `idempotency()` without `principal` logs one `console.warn` per route, naming the route and the fix. Nothing becomes mandatory in 1.x; a future major will require `principal` or `principal: false`.
- ffc0d09: Sessions destroyed by another request no longer come back. A request that loaded a session before a logout or a `revokeAll()` used to rewrite the record when it ended (sliding renewal), when it called `update()`, or when it called `rotate()`. Those writes now only replace a record that still exists, so the logout wins.
  
  - `update()` on a destroyed session drops the write; `rotate()` issues no new session in that case.
  - `SessionStore` gets an optional `touch(key, record)` method: it replaces a live record and returns `true`, or returns `false` and writes nothing. `MemorySessionStore` and `D1SessionStore` implement it atomically (D1 as one conditional `UPDATE`); `KVSessionStore` reads then writes, because KV has no compare-and-set. Stores without `touch` keep working: the middleware falls back to `get` then `set`.

### Patch Changes

- ffc0d09: `webhookSignature({ store })` no longer answers `200 { duplicate: true }` to a repeat delivery whose first attempt is still running, which made providers stop retrying a delivery that had not finished.
  
  - While the first attempt runs, a repeat answers `503 WEBHOOK_DELIVERY_IN_PROGRESS` with `Retry-After: 5`.
  - After a success, repeats answer `200 { duplicate: true }` as before.
  - A failed first attempt (a throw, or a 4xx or 5xx answer) releases the delivery id, so the provider's retry runs the handler. Before, only throws and 5xx did.
  - A crashed attempt holds its id for `pendingTtlMs` (default 5 minutes), then the retry is processed. Entries written by earlier versions still count as done.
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

### Minor Changes

- ef9f4a2: `idempotency` takes a `header` option: the request header that carries the key (default `Idempotency-Key`).
  
  - The name is matched case-insensitively and appears in the `IDEMPOTENCY_KEY_REQUIRED` and `IDEMPOTENCY_KEY_INVALID`
    messages. With a custom header, `Idempotency-Key` is an ordinary header: nothing is stored or replayed for it.
  - A value that is not a header name (empty, with spaces, a colon or non-ASCII characters) throws a `TypeError` when
    the middleware is created.
  - Without the option nothing changes.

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

- Updated dependencies [60c22c6]
  - @tupik/core@1.5.6

## 1.5.5

### Patch Changes

- Updated dependencies [d114484]
  - @tupik/core@1.5.5

## 1.5.4

### Patch Changes

- b78feeb: `logger({ includeHeaders: true })` and `errorReporter` now redact every request header whose name looks like a credential (it contains `auth`, `token`, `secret`, `signature`, `passw`, `session`, `api-key`, `cookie`, `csrf` or `xsrf`). Before, only the exact default list was redacted, so webhook secrets such as `asaas-access-token`, signatures such as `x-hub-signature-256` and custom auth headers reached the log or the error collector in clear.
  
  `idempotency` now fingerprints the query string together with the body. Reusing a key on the same path with other query parameters answers `422 IDEMPOTENCY_KEY_REUSED` instead of replaying the first response.
  
  `apiKey` refuses a record whose `expiresAt` is present but not a number later than now (for example `NaN` from a failed parse), so a bad expiry fails closed instead of never expiring.
  
  `verifyJwt` and the `jwt` middleware refuse tokens with a `crit` header, as RFC 7515 requires when no listed extension is understood.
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

### Minor Changes

- 26eb247: Review fixes for the middlewares. Several defaults are now safer; the first three can change what a consumer observes:
  
  - `MemoryStore`: `maxEntries` defaults to 100 000 live keys (LRU eviction). Pass `maxEntries: Infinity` to keep unbounded growth.
  - `helmet`: the default CSP adds `base-uri 'none'; form-action 'none'`, and the security headers now also apply to error responses (500, 405, and so on).
  - `csrf`: the secret must be at least 32 bytes (UTF-8), the same floor as `jwt`; a shorter one throws at creation.
  - `helmet`: `hsts.maxAge` must be a finite number of seconds, 0 or more, or it throws at creation.
  - `jwt`: the 401 message is the generic `Invalid token`; the exact reason stays in `verifyJwt`'s result.
  - `compress`: already-compressed media and archives (images other than SVG, audio, video, fonts, zip, PDF) are no longer gzipped, even with a declared `content-length`.
  - `cors`, `helmet`, `rateLimit`: a network-error response (`Response.error()`, status 0) is returned as is instead of becoming a 500.
  - `csrf`: a `cookieName` that names an `Object.prototype` member (for example `constructor`) no longer crashes the request.

### Patch Changes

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

### Minor Changes

- 55211e9: New `edgeCache` middleware: the Workers Cache API (`caches.default`) for public reads, decided by what each route
  declares. Only `GET`s of `access: 'public'` routes without authentication and without `pii`, `health` or `secret`
  response fields, from requests without `authorization` or `cookie`, are served from or stored in the cache; 200s are
  stored with `s-maxage` through `waitUntil` and a hit answers with the app's own `cache-control`.
  `@tupik/core` exports `getRouteMeta(ctx)`, the matched route's meta for middleware.
  `@tupik/edge` documents D1 read replicas (Sessions API) and Smart Placement.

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
