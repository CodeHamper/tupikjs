# Changelog

This file is a summary across the packages. The complete history of each package is its own `CHANGELOG.md`
(written by Changesets from the changesets of every release), and each release train has a GitHub release at
[github.com/CodeHamper/tupikjs/releases](https://github.com/CodeHamper/tupikjs/releases).

Tupik has nine version lines (`.changeset/config.json#fixed`, plus `@tupik/pages`, `@tupik/ui-native`,
`@tupik/ui-react`, `@tupik/postgres`, `@tupik/redis`, `@tupik/mobile` and `@tupik/mobile-updates` on their own).
Each line moves together inside itself, not across lines:

| Line | Packages | Current version | Changelog |
| --- | --- | --- | --- |
| Core, 1.x (semver since 1.0.0) | `@tupik/core`, `@tupik/schema`, `@tupik/node`, `@tupik/edge`, `@tupik/bun`, `@tupik/client`, `@tupik/openapi`, `@tupik/infra`, `@tupik/middleware`, `@tupik/testing`, `create-tupik`, `@tupik/env`, `@tupik/hono`, `@tupik/lint`, `@tupik/mcp`, `@tupik/password`, `@tupik/uws` | 1.22.2 | `packages/<name>/CHANGELOG.md` |
| UI, 0.x | `@tupik/ui`, `@tupik/ui-motion`, `@tupik/ui-charts`, `@tupik/ui-icons`, `@tupik/ui-blocks` | 0.7.2 | `packages/ui*/CHANGELOG.md` |
| Pages, 0.x | `@tupik/pages` | 0.12.1 | `packages/pages/CHANGELOG.md` |
| UI Native, 0.x | `@tupik/ui-native` | 0.2.2 | `packages/ui-native/CHANGELOG.md` |
| UI React, 0.x | `@tupik/ui-react` | not released yet | `packages/ui-react/CHANGELOG.md` |
| Postgres, 0.x | `@tupik/postgres` | 0.3.0 | `packages/postgres/CHANGELOG.md` |
| Redis, 0.x | `@tupik/redis` | 0.2.0 | `packages/redis/CHANGELOG.md` |
| Mobile, 0.x | `@tupik/mobile` | 0.2.1 | `packages/mobile/CHANGELOG.md` |
| Mobile Updates, 0.x | `@tupik/mobile-updates` | 0.1.1 | `packages/mobile-updates/CHANGELOG.md` |

The sections below list the release trains of the core line. A train is the set of versions bumped by one
"Version Packages" pull request; the date is the day that pull request merged. A package with no entry under a
train has no change in it; packages that only had a dependency bump are not listed.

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
