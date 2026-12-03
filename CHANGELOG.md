# Changelog

All `@tupik/*` packages and `create-tupik` share one version. Per-package history before 1.0 lives in each
package's `CHANGELOG.md`.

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
