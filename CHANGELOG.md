# Changelog

This file is a summary across the packages. The complete history of each package is its own `CHANGELOG.md`
(written by Changesets from the changesets of every release), and each release train has a GitHub release at
[github.com/CodeHamper/tupikjs/releases](https://github.com/CodeHamper/tupikjs/releases).

Tupik has nine version lines (`.changeset/config.json#fixed`, plus `@tupik/pages`, `@tupik/ui-native`,
`@tupik/ui-react`, `@tupik/postgres`, `@tupik/redis`, `@tupik/mobile` and `@tupik/mobile-updates` on their own).
Each line moves together inside itself, not across lines:

| Line | Packages | Current version | Changelog |
| --- | --- | --- | --- |
| Core, 1.x (semver since 1.0.0) | `@tupik/core`, `@tupik/schema`, `@tupik/node`, `@tupik/edge`, `@tupik/bun`, `@tupik/client`, `@tupik/openapi`, `@tupik/infra`, `@tupik/middleware`, `@tupik/testing`, `create-tupik`, `@tupik/env`, `@tupik/hono`, `@tupik/lint`, `@tupik/mcp`, `@tupik/password`, `@tupik/uws` | 1.24.4 | `packages/<name>/CHANGELOG.md` |
| UI, 0.x | `@tupik/ui`, `@tupik/ui-motion`, `@tupik/ui-charts`, `@tupik/ui-icons`, `@tupik/ui-blocks` | 0.10.0 | `packages/ui*/CHANGELOG.md` |
| Pages, 0.x | `@tupik/pages` | 0.18.1 | `packages/pages/CHANGELOG.md` |
| UI Native, 0.x | `@tupik/ui-native` | 0.2.2 | `packages/ui-native/CHANGELOG.md` |
| UI React, 0.x | `@tupik/ui-react` | 0.1.2 | `packages/ui-react/CHANGELOG.md` |
| Postgres, 0.x | `@tupik/postgres` | 0.3.1 | `packages/postgres/CHANGELOG.md` |
| Redis, 0.x | `@tupik/redis` | 0.2.1 | `packages/redis/CHANGELOG.md` |
| Mobile, 0.x | `@tupik/mobile` | 0.2.2 | `packages/mobile/CHANGELOG.md` |
| Mobile Updates, 0.x | `@tupik/mobile-updates` | 0.1.2 | `packages/mobile-updates/CHANGELOG.md` |

The sections below list the release trains of the core line, newest first. A train is the set of versions bumped by
one "Version Packages" pull request; the date is the day that pull request merged. A package with no entry under a
train has no change in it; packages that only had a dependency bump are not listed. The 0.x lines release on their
own schedules; see "Other version lines (0.x)" at the end for where their contents and dates live.

## 1.24.4 (2026-12-28)

- `create-tupik`: the published package now ships the dependency ranges of the current Pages starter (`@tupik/pages`
  `^0.18.1`, `@tupik/ui` and its helpers `^0.10.0`).

## 1.24.3 (2026-12-28)

- `create-tupik`: migration guides for `--from hugo` and `--from jekyll`: redirects for an address whose last segment
  has a dot also list the form without the final slash, and a Hugo taxonomy term with a dot (`/tags/node.js/`) moves to
  `/tags/node-js/`.

## 1.24.2 (2026-12-28)

- `create-tupik`: migration guides for `--from hugo` and `--from jekyll`: only the dots of the last segment become `-`
  (`release-1.2.md` and `release-1.2/index.md` become `release-1-2`, `v1.2/install.md` stays `v1.2/install`), the page
  of a section in a folder with a dot (`v1.2/_index.md`) is written as `v1-2` with a redirect from its old address, and
  the Jekyll redirect for `/page2/` matches `trailingSlash: 'always'`.

## 1.24.1 (2026-12-28)

- `create-tupik`: migration fixes for Hugo (translations out of the default collection, language stripped from slugs,
  `.html` addresses left out of the sitemap, `hugo list all` including future and expired pages), Jekyll (posts with
  several categories and `/page2/`), dot segments in file names (slug and redirect) and a second `--from`, which is now
  refused.
- `@tupik/password`: the documentation notes that adding or replacing a pepper ends sessions carrying a
  `passwordFingerprint`; the sign-in example updates `user.passwordHash` and passes the same `profile` to `needsRehash`
  and `hashPassword`.

## 1.24.0 (2026-12-27)

- `create-tupik`: `--from` accepts `hugo`, `jekyll` and `next` next to `astro`. Each writes the Pages starter and its
  own `MIGRATION.md` with mapping tables and `TODO(migration)` items; the CLI does not read the old project or convert
  files.
- `@tupik/password`: the README explains how to add a pepper to existing hashes; `needsRehash` does not detect a hash
  made without one.

## 1.23.1 (2026-12-27)

- `create-tupik`: all four Pages starters save the colour theme under `tupik-theme` (the key `@tupik/ui` uses), accept
  `light`, `dark` and `auto`, and follow the system preference when nothing is saved.
- `@tupik/middleware`: an IPv6 address with a dotted IPv4 part before its end (`38.6.71.0::`) is no longer read as an
  address: `isBlockedIpAddress` blocks it, `ipAllow` refuses it and `clientIp` treats it as unknown.
- `@tupik/password`: `hashPassword`, `verifyPassword` and `shortHash(value, { secret: undefined })` throw `TypeError`
  when `secret` is present but empty or invalid, instead of silently dropping the pepper or secret.

## 1.23.0 (2026-12-27)

- `@tupik/middleware`: outbound URL checks (`assertPublicHttpsUrl`, `isPublicHttpsUrl`, `isBlockedIpAddress`), per-use
  HMAC key derivation with `keyContext` in `signJwt`, `verifyJwt`, `jwt` and `csrf` (HKDF-SHA-256, off by default), and
  `deriveHmacKey`.
- `@tupik/password`: `passwordFingerprint(phc)` to end sessions when a password changes, and `shortHash` for short
  keyed hashes of IPs, e-mail addresses and slugs.

## 1.22.3 (2026-12-27)

- `@tupik/testing`: store contracts tolerate slow machines when `elapse` waits for real: TTL cases keep more slack,
  cases that do not inspect expiry use a long TTL, and the longest case waits `3 * ttlMs` (give tests a timeout above
  that).

## 1.22.2 (2026-12-27)

- `create-tupik`: the `--template mobile` README explains a lost session refresh response and what to weigh before
  accepting the replaced token for longer.

## 1.22.1 (2026-12-26)

- `create-tupik`: the release checklist of `--template mobile` covers publishing over-the-air updates from the project
  workflow with `@tupik/mobile-updates` and the transport of `@tupik/mobile`.

## 1.22.0 (2026-12-26)

- `create-tupik`: `--template mobile` creates an Expo app with an example Tupik API, typed calls, a session in secure
  storage, reconnecting live events, deep links into the app, a GitHub Actions workflow that builds signed apps and a
  release checklist. The project uses npm.

## 1.21.0 (2026-12-24)

- `@tupik/core`: `createApp({ accessFirst: true })` answers 401 before reading or validating the body of a route that
  needs a principal; an anonymous request with an invalid body gets 401 instead of 400. `check` and `owner` still run
  after validation; the default is unchanged.

## 1.20.0 (2026-12-24)

- `@tupik/core`: `ctx.json(data, contentType)` sends the given content type; `createApp({ onRefusal })` answers
  validation (400) and access (401, 403, 404) refusals with a custom format; a route can set its own `bodyLimit`, higher
  or lower than the app limit (the server limit must cover it).

## 1.19.0 (2026-12-24)

- `@tupik/middleware`: `session.destroy()` also ends a session rotated meanwhile (records carry a `lineage` and stores
  can implement `destroy(key, record)`); `idempotency` replays drop the `ratelimit` headers of the first response.
- `@tupik/testing`: `sessionStoreContract` covers the optional `destroy(key, record)`.

## 1.18.1 (2026-12-24)

- `@tupik/client`: `timeout` and `signal` of the client, and `signal` of `connectSse`, always end the call; a garbage
  collection while waiting could previously drop the abort or timeout.

## 1.18.0 (2026-12-24)

- `@tupik/core`: registering a route refuses `__proto__` as a parameter or wildcard name.
- `@tupik/middleware`: `clientIp()` and `rateLimit({ trust })` return only an IP address (ports and IPv6 zones
  dropped, IPv4-mapped addresses normalized); a non-address gives no IP and `rateLimit` follows `onMissingKey`, so with
  the default such a request is no longer counted.
- `@tupik/node`: `serve` gains `return503OnClosing`, `connectionTimeout` and `keepAliveTimeout` (plus
  `maxRequestsPerSocket`), all off by default.

## 1.17.0 (2026-12-23)

- `@tupik/middleware`: `onceInBatch(db, ...)` commits a D1 batch once per idempotency key; `session.rotate()` is one
  atomic step in the memory and D1 stores, with an optional `SessionStore.rotate(key, newKey)`.
- `@tupik/testing`: `sessionStoreContract` covers the optional `rotate(key, newKey)`.

## 1.16.0 (2026-12-23)

- `@tupik/core`, `@tupik/node`, `@tupik/uws`: JSON request bodies are read straight into one buffer and request streams
  and headers are created on demand; `NodeRequest` accepts a `BodySource`.
- `@tupik/middleware`: compact `D1TtlStore` schema and batched purge; retries and error reporting for store failures
  in `idempotency` and `webhookSignature`; `session.extend()` atomic renewal.
- `@tupik/testing`: `sessionStoreContract` and `rateLimitStoreContract`, and new `ttlStoreContract` cases.
- `@tupik/infra`: the `Storage` documentation states that only the in-memory implementation exists.

## 1.15.0 (2026-12-23)

- `@tupik/core`: a path-only request target routes by its path and a leading `//` is no longer read as an authority;
  request bodies keep memory near their size; a refused route pattern leaves no partial segments in the router.
- `create-tupik`: `--force` refuses to write through a symbolic link inside the chosen folder.
- `@tupik/mcp`: MCP `2026-07-28` (stateless, older clients still served), `server/discover`, request header checks,
  the `cache` option and trace context in `_meta`.
- `@tupik/middleware`: signatures are accepted only in canonical spelling; `timeout` cancels a response body that
  arrives after its deadline.
- `@tupik/node`: a `HEAD` response does not read its body and cancels a streamed body; request bodies grow one buffer.
- `@tupik/openapi`: `tupik contract check` reports `type-changed`; `generateOpenApiDocument` can write OpenAPI 3.2
  with `openapiVersion: '3.2.0'` and describes event streams with `eventStream`.

## 1.14.0 (2026-12-23)

- `@tupik/core` and `@tupik/schema`: the documentation states where response shaping applies (objects a handler returns
  and `ctx.json`; other responses are sent as they are, `secret` fields included).
- `create-tupik`: new projects run `tupik contract check --fail-on-weakening` in their `contract` and `check` scripts;
  the generated guidance says not to weaken a rule to pass a check.
- `@tupik/lint`: `tupik/no-raw-row-response` also warns about a row in hand-built responses.
- `@tupik/node` and `@tupik/uws`: a request whose sender disconnects mid-upload answers 499
  `CLIENT_DISCONNECTED` instead of a logged 500 error.
- `@tupik/openapi`: `tupik contract check` reports protections that got weaker than the baseline, with
  `--fail-on-weakening` and `WEAKENED` lines; new exports `detectWeakenings`, `formatWeakenings`, `hasWeakenings`; the
  snapshot records `unshaped`, `rateLimited` and `fields`; `tupik audit` and `tupik scan` gain `security-weakened`.

## 1.13.0 (2026-12-23)

- `@tupik/client`: `error.code` on a typed call includes the engine problem codes (such as `VALIDATION_ERROR`), with the
  new `EngineProblemCode` type.
- `create-tupik`: a literal `--` is ignored, so pnpm and bun flag forwarding works.
- `@tupik/middleware`: `idempotency({ pendingTtlMs })`, optional `TtlStore.setIf` and `deleteIf`, and attempt ids so a
  late attempt cannot finish another entry.
- `@tupik/node` and `@tupik/uws`: a body above `bodyLimit` answers 413 without a logged stack trace or `onError`
  call; `PayloadTooLargeError` is an `HttpError` with `PAYLOAD_TOO_LARGE`.
- `@tupik/openapi`: contract snapshots record declared route error codes and report `error-removed`,
  `error-status-changed` and `error-added`.
- `@tupik/testing`: `fuzz` and `tupik fuzz` shrink a failing input (`minimal`, `replay`, `reproducible`), plus
  `createTestClock()`, `injectFaults()` and `setIf`/`deleteIf` cases in `ttlStoreContract`.
- `@tupik/core`, `@tupik/middleware`, `@tupik/node`, `@tupik/uws`, `@tupik/testing`, `@tupik/schema` and
  `@tupik/lint`: README examples checked against the code and updated (no runtime change).

## 1.12.1 (2026-12-22)

- `@tupik/uws` and `@tupik/password`: the measurements in the READMEs name the version, the commit and the machine. No
  code changed.

## 1.12.0 (2026-12-22)

- `create-tupik`: the Pages themes use the application components of Tupik UI 0.6 (command palette, date field, bottom
  sheet, resizable panes, carousel) and their forms and searches work.

## 1.11.0 (2026-12-21)

- `@tupik/core`: `secret` fields are removed from what is serialized, so a value with `toJSON` or a getter no longer
  sends them. If a route returned such an object with a `secret` field, consider the values exposed.
- `@tupik/core`: `createApp({ errorFormat: 'problem' })` answers every engine error as RFC 9457, and
  `createApp({ middlewareFirst: true })` runs the app middleware before the input is read. Both are off by default.
  Validation errors carry `code: 'VALIDATION_ERROR'`, and the problem `type` URIs point to `tupik.org`.
- `@tupik/node`: `serve` runs the `onStartup` hooks before it listens and the `onShutdown` hooks after the drain.
- `@tupik/middleware`: a destroyed session no longer comes back through a concurrent request; `webhookSignature` answers
  503 while the first attempt of a delivery runs; `idempotency` without a `principal` warns, and `principal: false`
  states that sharing keys is deliberate.
- `@tupik/openapi`: `acceptAudit` takes a scope; new audit rules `idempotency-without-principal` and
  `response-not-shaped`; contract snapshots are version 2 and record required fields and enum values.
- `@tupik/client`: a route param without a value stops the call before any request is sent, and WebSocket reconnects back
  off when a server accepts and closes at once.
- `@tupik/lint`: the injection rules follow request data through reassigned variables, and a suppression comment with an
  unknown rule id is reported.
- `@tupik/env` and `@tupik/infra`: environment errors never show the received value; the logger redacts more key names and
  the password of a URL.

## 1.10.0 (2026-12-19)

- `@tupik/openapi`: `tupik scan <module>`, one security gate that runs the route audit, `tupik-lint` with the
  `security` preset by default and the strict data checks.

## 1.9.0 (2026-12-19)

- `@tupik/lint`: 16 new security rules (injection, request data steering the server, denial of service), a shared
  request-data flow analysis, presets and inline suppression. The rule ids are `tupik/...`.

## 1.8.0 (2026-12-17)

- `@tupik/env`: `publicEnv(definition, env, keys)` returns the listed variables for the browser.
- `@tupik/testing`: form helpers for `@tupik/pages` pages (`submitForm`, `expectRedirect`, `expectFormErrors`).
- `create-tupik`: the four Pages themes have a new look, built on the Tupik UI tokens. Routes and data are unchanged.

## 1.7.0 (2026-12-17)

- `@tupik/node`: `serve` drains on `SIGTERM` and `SIGINT`. Requests in flight finish, idle keep-alive
  sockets close, and after `shutdownTimeout` (10 s by default) the rest is dropped.
- `@tupik/middleware`: `idempotency` takes a `header` option for the key header (default `Idempotency-Key`).

## 1.6.0 (2026-12-14)

- `@tupik/schema/builders`: schema constructors (`object`, `string`, `array`, `record`, `union`, ...) with no validator
  library. Opt-in: the main `@tupik/schema` module is unchanged and still bundles no validator.
- `create-tupik`: the API examples declare their schemas with these builders.

## 1.5.0 (2026-12-06)

- `@tupik/core`: data classes reach the Zod, Valibot and JSON Schema dictionary forms (`record`, `map`, `set`,
  `catchall`, `pipe`, `lazy`, `additionalProperties`). `compileResponseShaper` is exported, so `@tupik/pages` cuts page
  props with the API rules. An object with `toJSON` in a response is cut by what `toJSON` returns. `parseCookies` returns
  a prototype-less record. `ctx.query` is faster. An `onSend` hook that throws reaches `onError`.
- Patch releases 1.5.4 to 1.5.6 of the core: `HttpError` validates its status; encoded `%2F`, `%5C` and `%00` stay encoded
  in path params; `ctx.headers` and `ctx.query` keep undeclared keys next to the validated values; an empty issue list is
  a failure; `secret` fields never leave through a status without a schema; `onError` hooks always receive an `Error`.
- `@tupik/schema`: an `undefined` property inside an array or an object is omitted, as `JSON.stringify` does.
- `@tupik/middleware`: `MemoryStore` at `maxEntries` answers a new key 429 instead of evicting a live one; `rateLimit`
  rejects a non-finite `windowMs` or `limit`.
- `@tupik/hono`: `fallthrough` no longer replaces the app's `notFound`.
- Adapters (`@tupik/uws`, `@tupik/node`, `@tupik/bun`, `@tupik/edge`): fixes to `close()`, to responses that fail after
  the status line, and to the shared request handling.
- `@tupik/lint`: `tupik/no-dynamic-key-write`; `tupik/no-unscoped-lookup` counts only a comparison against the
  principal's owner or tenant. `@tupik/mcp` turns wildcard routes into tools that refuse `.` and `..` segments.
  `@tupik/testing` reports classified fields that leak in error responses. `@tupik/env` accepts `g` and `y` patterns.
  `@tupik/infra` redacts what `toJSON` returns. `@tupik/password` keeps the previous module when `initPassword` fails.

## 1.4.1 (2026-12-02)

- `@tupik/node` and `@tupik/uws`: JSON bodies are read once instead of through a tee (`NodeRequest` implements the
  engine's read-once hook and keeps the bytes for later `text()`, `json()`, `body` and `clone()`). Measured on a
  validated JSON POST with autocannon (64 connections): `@tupik/uws` from about 15k to 24k requests per second,
  `@tupik/node` from about 10k to 13k.
- Tooling: pnpm 10 and Changesets 3; the throughput target is now relative (at least 90% of bare `node:http` on the
  same machine; measured 97%).

## 1.4.0 (2026-12-02)

- `@tupik/middleware`: new `edgeCache`, the Workers Cache API (`caches.default`) for public reads, decided by what each
  route declares. Only `GET`s of `access: 'public'` routes without authentication and without `pii`, `health` or
  `secret` response fields, from requests without `authorization` or `cookie`, are served from or stored in the
  cache; 200s are stored with `s-maxage` through `waitUntil`, and a hit answers before the handler runs.
- `@tupik/core`: `getRouteMeta(ctx)` exposes the matched route's meta (access, auth, data classes, tags) to middleware.
- `@tupik/uws`: `upgradeWebSocket` works on `serveUws` with the `@tupik/node` contract: the upgrade runs the whole
  pipeline before the 101, so an anonymous client gets its 401 as plain HTTP. `@tupik/node` exports `takeUpgrade`,
  `UPGRADE_STATUS` and `AcceptedUpgrade` for other drivers.
- `@tupik/edge` and the site: a Cloudflare guide for the edge cache, D1 read replicas (Sessions API) and Smart
  Placement.

## 1.3.0 (2026-12-02)

- New `@tupik/uws`: serve a Tupik app on uWebSockets.js (`serveUws`, `createUwsHandler`) with the same request
  handling as `@tupik/node` (lightweight request, safe `Host` check, streamed bodies with backpressure and 413,
  streamed responses, abort signal). Measured on the same machine: about 39.5k against 28.4k requests per second
  on a JSON GET. `uWebSockets.js` is a peer dependency installed from its GitHub tag.
- `@tupik/node` exports `requestUrl`, the request URL builder both adapters use.
- `@tupik/edge`: verified on Fastly Compute (Viceroy 0.23.0, `@fastly/js-compute` 4.3.0) with `smoke:fastly`. Wire it
  with `addEventListener('fetch', ...)`; configuration comes from `fastly:env`.
- `@tupik/core`: JSON bodies of native requests (Workers, Deno, Bun) are read once instead of through a tee, with the
  runtime's reader when the length is declared; `ctx.req` stays readable from the same bytes. A validated JSON POST
  on local workerd went from about 93 to 62 µs per request.

## 1.2.1 (2026-12-02)

- `create-tupik`: new projects link to the documentation at https://tupik.org.
- The documentation site moved to [tupik.org](https://tupik.org).

## 1.2.0 (2026-12-02)

- `@tupik/node`: native WebSocket upgrade (RFC 6455, no new dependency). `upgradeWebSocket(ctx, handlers, options)`
  accepts the connection only after hooks, middleware and `access` ran, so an anonymous client gets its 401 before
  the handshake. Limits by default: 1 MiB per message, 120 s idle, optional `origin` allow list. `dispatchUpgrade`
  covers custom servers.
- `@tupik/edge`: verified on Deno 2.9.6 with `Deno.serve(toEdgeHandler(app))` and a real smoke test.
- `@tupik/core` and `@tupik/client`: the typed app costs about 16% fewer type instantiations (500 routes with the
  client: 120.5k to 101.5k), with the same public types. The published core bundle drops member JSDoc comments
  (16.6 kB gzip); the declarations keep them.
- Releases are published by CI with npm Trusted Publishing and provenance.

## 1.1.0 (2026-12-02)

- `@tupik/edge`: `createEdgeWorker(app, { scheduled, queue, email })` exports Cron Trigger, Queue and Email Routing
  handlers next to `fetch`. A per-message queue consumer acks each message that resolves and retries the ones that
  throw, logging only the error name and message id.
- `@tupik/lint`: `tupik/no-hardcoded-secret` no longer flags a CSS custom property (`--color-primary`) stored under a
  name that contains "token".
- `create-tupik`: new projects depend on `^1.1.0`.

## 1.0.0 (2026-12-02)

First stable release, published on npm (`@tupik/*` and `create-tupik`) with the source at
[github.com/CodeHamper/tupikjs](https://github.com/CodeHamper/tupikjs). From now on the public API follows
semver: any runtime or type-level break needs a major. All 16 packages move to `1.0.0` together.

```bash
npm create tupik@latest my-api
# or add it to an existing project
pnpm add @tupik/core @tupik/node
```

### Breaking changes since 0.2.1

- Every route declares `access` (`'public'`, `'authenticated'`, a policy or `{ auth, check, owner }`), on the
  route or as a module default; without it the route does not compile and `register` throws.
- Responses with a known response schema are stripped to the declared fields by default
  (`createApp({ response: 'off' })` restores the old behaviour); `secret` fields never leave.
- `TupikContext`, `ModuleBuilder`, `TupikApp`, `WithRoute`, `RouteTypeInfo` and `Handler` gain type parameters;
  `RouteContract` requires `access` and `meta`.
- `@tupik/client`: failures carry `kind` and `response` is `undefined` for network, timeout and abort.
- `@tupik/openapi`: a schema that cannot be converted throws naming the route (`onMissingConverter: 'warn'`
  keeps the old output); apps with route metadata emit `security`, `x-access` and problem responses.
- `@tupik/middleware` and `@tupik/infra`: safer defaults in `rateLimit` (no header trust without `trust`),
  `jwt` (`exp` required, secrets of at least 32 bytes), `csrf` (`__Host-` cookie, `Sec-Fetch-Site` check),
  `cors` (no `*` with credentials), `serializeCookie` (`Secure`, `HttpOnly`, `SameSite=Lax`), `compress`
  (streams unknown-length text) and `createLogger` (default redaction list, IP masking, no stacks by default).

### Core: secure by construction

- Access rules per route with `createApp({ authenticate })`, a typed `ctx.principal` and the `owner` guard
  against BOLA (someone else's record answers 404 by default). Policies fail closed.
- Data classes: `classify(schema, { email: 'pii', diagnosis: 'health', passwordHash: 'secret' })` marks the
  field schemas, so derived schemas (`pick`, `omit`, `extend`, arrays, unions) keep them; `routeDataClasses` and
  `schemaDataClasses` expose them to loggers, tracing, OpenAPI, MCP and fuzzing.
- Response shaping (`response: 'strip' | 'validate' | 'off'`) and a typed error catalog (`defineErrors`,
  `ctx.fail(code)`, RFC 9457 problems).
- Route metadata (`meta.access`, `auth`, `dataClasses`, `errors`, `tags`), `inspectRoutes(app)` and
  `withTags(mw, tag)`.
- `ctx.getPrincipal()`, `ctx.redirect()` that refuses unsafe targets, `ctx.cookie()` and `ctx.setCookie()`.
- Fixes: a `Host` header that could change the routed path answers 400 on `@tupik/node`; 405 with `Allow`
  and `OPTIONS` without a route; `app.notFound`; HEAD falls back to GET; encoded slashes stay encoded in
  wildcards; validator exceptions become a generic 500.

### Middlewares

- New: `session` (opaque cookie, hashed ids, memory, D1 and KV stores), `tenant`, `clientIp`, `bodyLimit`,
  `timeout`, `webhookSignature` (GitHub, Stripe and Asaas presets), `idempotency`, `captcha` (Turnstile),
  `apiKey`, `audit`, `errorReporter`, `etag`, `cacheControl`, `locale`, `maintenance`, `basicAuth`, `ipAllow`
  and `tracing` (OpenTelemetry spans without query, body or personal data).
- Earlier middlewares kept: `cors`, `rateLimit` (memory, Cloudflare Rate Limiting and Durable Object
  stores), `jwt` (with `audience`, `issuer` and key rotation), `logger`, `compress`, `helmet`, `requestId`,
  `cookies`, `timing` and `csrf` (now bound to the session).
- Every error answers RFC 9457 `application/problem+json` with a `code`; Cloudflare bindings are duck-typed.

### Tools

- `@tupik/openapi`: OpenAPI 3.1 from the route metadata (security, `x-access`, `x-data-class`, problem
  responses), contract snapshots with access and data class changes, and the `tupik` CLI (`audit` with text,
  JSON and SARIF output, `data-map`, `contract`, `fuzz`, `lint`); `defineSubjectRequests` for data export and
  erasure; `acceptAudit(rule, reason)`.
- `@tupik/testing`: `generateAccessTests`, `fuzz` and the `tupik-fuzz` CLI with hostile inputs from each
  route's schema, plus `expectValid`, `expectProblem`, `expectContract` and `expectType`.
- `@tupik/client`: per-call `signal`, `timeout`, `credentials` and `headers`, opt-in retry, results that
  never reject, typed problem codes, `connectSse` and a reconnecting WebSocket.
- `create-tupik`: templates with an access rule on every route, an `authenticate` stub, `AGENTS.md`,
  `llms.txt`, the Tupik skill and `audit` and `data-map` scripts.

### New packages

- `@tupik/env`: environment and Cloudflare bindings validated at startup, with inferred types and secrets that
  never print.
- `@tupik/hono`: mount a Tupik app inside Hono (`toHono`, `tupikHandler`, `honoAuthenticate`) and migrate
  one route at a time.
- `@tupik/lint`: static rules for BOLA, raw row responses, logged request data and hard-coded secrets, with
  the `tupik-lint` CLI and SARIF output.
- `@tupik/mcp`: expose opt-in routes as MCP tools over Streamable HTTP, with personal and health fields
  removed unless released.
- `@tupik/password`: Argon2id compiled to a 34 kB WebAssembly module, OWASP and Workers-friendly profiles,
  pepper and constant-time verification.

### Performance

- `app.handle()` returns the `Response` synchronously when nothing has to wait; validation skips `await`
  when every validator is synchronous; `createRunner` is the synchronous-capable pipeline.
- `@tupik/node`: lazy abort signal, one web stream over the socket for the body, host cache and
  `serve({ workers })` with `SO_REUSEPORT` on Linux.
- `@tupik/bun`: routes registered with `Bun.serve({ routes })`.
- `@tupik/schema`: `fromAjv`, `fromTypeBox` and `fromTypia` adapters for precompiled synchronous validators.

## Other version lines (0.x)

The 0.x lines move on their own release trains. The contents of each version are in the package changelogs
(`packages/*/CHANGELOG.md`); the release dates are in the GitHub releases and Git tags:

- `@tupik/pages` (0.18.1): `packages/pages/CHANGELOG.md`
- Tupik UI (`@tupik/ui`, `@tupik/ui-motion`, `@tupik/ui-charts`, `@tupik/ui-icons`, `@tupik/ui-blocks`, lockstep at
  0.10.0): `packages/ui/CHANGELOG.md`, `packages/ui-motion/CHANGELOG.md`, `packages/ui-charts/CHANGELOG.md`,
  `packages/ui-icons/CHANGELOG.md`, `packages/ui-blocks/CHANGELOG.md`
- `@tupik/ui-native` (0.2.2): `packages/ui-native/CHANGELOG.md`
- `@tupik/ui-react` (0.1.2): `packages/ui-react/CHANGELOG.md`
- `@tupik/postgres` (0.3.1): `packages/postgres/CHANGELOG.md`
- `@tupik/redis` (0.2.1): `packages/redis/CHANGELOG.md`
- `@tupik/mobile` (0.2.2): `packages/mobile/CHANGELOG.md`
- `@tupik/mobile-updates` (0.1.2): `packages/mobile-updates/CHANGELOG.md`
