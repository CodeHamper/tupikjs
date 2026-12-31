# @tupik/edge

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

- 26eb247: Adapter fixes from the second review (uWS, node, Bun, edge):
  
  - `@tupik/uws`: `close()` also drops the idle keep-alive connections (a request on one of them after `close()` now fails) and ends in-flight responses with `Connection: close`. Calling it twice is safe.
  - `@tupik/uws`: a request body the app stops reading before its end closes the connection once the response is out, as `@tupik/node` does. The body limit can no longer be left unenforced on a socket that stays open.
  - `@tupik/uws`: a GET, HEAD or OPTIONS request with a body is served as bodyless (it used to answer 500 to a plain `fetch` app).
  - `@tupik/uws`: the headers of an idle stream (SSE) go out before its first chunk, as on `@tupik/node`.
  - `@tupik/node`: a GET, HEAD or OPTIONS `NodeRequest` converts to a native `Request` without its body, instead of throwing. The bodyless rule is exported as `requestHasBody`, shared with the uWS driver.
  - `@tupik/node`: a crashed cluster worker is respawned after a backoff (100 ms, doubling up to 5 s), and the primary stops respawning after 10 consecutive deaths without a listening worker.
  - `@tupik/bun`: `serveBun` forwards every other `Bun.serve` option (`tls`, `idleTimeout`, `maxRequestBodySize`...); the returned server exposes `port`.
  - `@tupik/edge`: a throwing `onError` of a queue consumer no longer aborts the rest of the batch.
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

- 55211e9: New `edgeCache` middleware: the Workers Cache API (`caches.default`) for public reads, decided by what each route
  declares. Only `GET`s of `access: 'public'` routes without authentication and without `pii`, `health` or `secret`
  response fields, from requests without `authorization` or `cookie`, are served from or stored in the cache; 200s are
  stored with `s-maxage` through `waitUntil` and a hit answers with the app's own `cache-control`.
  `@tupik/core` exports `getRouteMeta(ctx)`, the matched route's meta for middleware.
  `@tupik/edge` documents D1 read replicas (Sessions API) and Smart Placement.
- Updated dependencies [55211e9]
  - @tupik/core@1.4.0

## 1.3.0

### Patch Changes

- 83882d9: Fastly Compute verified: a real smoke test (`pnpm --filter @tupik/edge smoke:fastly`) compiles a Tupik app with
  `@fastly/js-compute` 4.3.0 and serves it on Viceroy 0.23.0 through `fastly compute serve` (public and authenticated
  routes, 401, 404, 405, a validated JSON body and malformed JSON). The README documents the wiring:
  `addEventListener('fetch', (event) => event.respondWith(handler(event.request, undefined, event)))`, with
  `ctx.runtime.env` undefined and the `FetchEvent` as `ctx.runtime.executionCtx`.
- Updated dependencies [83882d9]
  - @tupik/core@1.3.0

## 1.2.1

### Patch Changes

- @tupik/core@1.2.1

## 1.2.0

### Patch Changes

- `@tupik/node` upgrades WebSocket connections natively (RFC 6455, no new dependency). A route accepts the upgrade
  with `upgradeWebSocket(ctx, { open, message, close, error }, options)` after hooks, middleware and `access` ran, so
  an anonymous client gets its 401 before the handshake. Options: `maxPayload` (default 1 MiB, 1009 above it),
  `idleTimeout`, `closeTimeout`, `origin` (403 for other origins) and `protocols`. `serve` handles upgrades unless
  another `'upgrade'` listener is attached or `webSocket: false` is passed; `dispatchUpgrade` covers custom servers.
  `server.close()` sends 1001 to open sockets.

  `@tupik/edge` is verified on Deno 2.9.6 (`Deno.serve(toEdgeHandler(app))`) by a real smoke test,
  `pnpm --filter @tupik/edge smoke:deno`. Fastly is still not verified.

- Updated dependencies
  - @tupik/core@1.2.0

## 1.1.0

### Minor Changes

- `createEdgeWorker(app, { scheduled, queue, email })` exports Cron Trigger, Queue and Email Routing handlers next to `fetch`. A per-message queue consumer acks each message that resolves and retries the ones that throw, logging only the error name and message id.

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
