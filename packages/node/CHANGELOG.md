# @tupik/node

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

- a5e7d40: The cache of known `Host` values evicts only its oldest entry when full, so it no longer clears all entries at
  once. A burst of distinct `Host` headers still evicts older names one at a time. It stays bounded at 64 entries.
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

### Minor Changes

- 6b1debb: `serve` has three new options, all off by default. `return503OnClosing: true` answers 503 (code `HTTP_ERROR`), without
  running the app, to a request or a WebSocket upgrade that arrives on an open connection while the server closes, and
  sends `Connection: close` with the answers of the requests in flight, unless the handler set that header itself.
  
  `connectionTimeout` (`server.timeout`) destroys a socket without traffic for that many milliseconds; while a keep-alive
  socket waits for its next request, `keepAliveTimeout` applies instead, unless it is 0. `maxRequestsPerSocket` limits the
  requests served on one keep-alive socket. The two limits throw a `RangeError` at startup unless they are integers of 0 or
  more.

### Patch Changes

- Updated dependencies [6b1debb]
  - @tupik/core@1.18.0

## 1.17.0

### Patch Changes

- @tupik/core@1.17.0

## 1.16.0

### Patch Changes

- 5d43ef6: Requests with a body are answered faster on `@tupik/node` and `@tupik/uws`. The engine reads a JSON body straight from
  the server into one buffer, and the web stream and the `Headers` of the request are only created when a handler, a hook
  or a middleware asks for them. `ctx.req.body`, `text()`, `json()`, `clone()`, the body limits and the 413, 415 and 499
  answers work as before.
  
  `new NodeRequest(...)` of `@tupik/node` also takes a `BodySource` (`{ open(), read(limit) }`) as its body, for servers
  that have the bytes and not a stream.
- Updated dependencies [5d43ef6]
  - @tupik/core@1.16.0

## 1.15.0

### Patch Changes

- d1e30cf: A response to a `HEAD` request on the Node driver no longer reads its body. A streaming body handed to the driver
  by an app's `fetch` is cancelled instead, so its source stops, as it already did for responses built by `createApp`.
  The request body of the driver is also read into one buffer that grows up to the limit, not kept chunk by chunk,
  so a body sent in one-byte chunks costs about its size in memory.
- Updated dependencies [d1e30cf]
- Updated dependencies [d1e30cf]
  - @tupik/core@1.15.0

## 1.14.0

### Patch Changes

- d458df3: A client that leaves in the middle of an upload is no longer logged as a failure of the handler, nor sent to the `onError`
  hooks of a Tupik app. The read of the body now fails with an `HttpError` (499, `CLIENT_DISCONNECTED`) on both drivers, so access
  logs and traces show 499 instead of 500. It used to be a plain `Error`, with a different message on each driver. Any other error,
  also one the handler throws after the client left, is still logged.
- Updated dependencies [9558b88]
  - @tupik/core@1.14.0

## 1.13.0

### Patch Changes

- 4034d5e: A request body above `bodyLimit` no longer writes a stack trace to the log, nor calls the `onError` hooks of a Tupik app: it is
  answered 413 like the other failures of the client. `@tupik/uws` logged every one of them, and `@tupik/node` the ones sent
  without a `content-length`. `PayloadTooLargeError` of `@tupik/node` is now an `HttpError` with the code `PAYLOAD_TOO_LARGE`.
  `@tupik/uws` refuses a `content-length` above the limit before the app runs, as `@tupik/node` does; before, the handler ran and
  its answer was replaced by the 413. Failures of a handler are still logged.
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
- ffc0d09: `serve()` runs the app's lifecycle hooks. It waits for `app.start()` (`onStartup`) before it listens, and on `SIGTERM`/`SIGINT` calls `app.stop()` (`onShutdown`) once the requests in flight are done, also in the workers of a cluster. If a startup hook fails the server does not listen and emits `'error'`, which ends the process when nobody listens for it. An app without `onStartup` hooks listens at once, as before. If you call `app.start()` or `app.stop()` yourself, the hooks still run once.
  
  `app.start()` shares one run between concurrent calls and can be retried after a failure. `app.stop()` runs every hook even when one fails: a single failure rejects as it is, several as an `AggregateError`. New: `app.hasStartup`.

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

### Minor Changes

- ef9f4a2: `serve` drains the server on `SIGTERM` and `SIGINT`.
  
  - On either signal the server stops accepting connections, the requests in flight run to their end and each
    keep-alive socket is closed as soon as it is idle. After `shutdownTimeout` (default 10 000 ms, the option the
    cluster mode already had) what is still open is dropped.
  - When every server of the process is drained, the process ends with the same signal, so it still ends with timers
    or connection pools open. An application with its own listener for the signal keeps control of the exit. A second
    signal during the drain ends the process at once.
  - One listener per signal serves every server of the process and is removed when the last one closes.
  - `gracefulShutdown: false` turns it off. With `workers`, the primary process keeps handling the signals as before.
  - `shutdownTimeout` is now checked at startup: `NaN` or a negative value throws a `RangeError`, and `Infinity` waits
    without a limit (in cluster mode it used to kill the workers at once).
  
  Behaviour change: a single-process server that received `SIGTERM` used to end immediately, cutting the requests in
  flight; it now answers them first (for up to `shutdownTimeout`).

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

- 8f296cb: `bodyLimit` (in `serve`, `dispatch` and `toWebRequest`) and the WebSocket `maxPayload` no longer fail open on a bad value. `NaN` (for example `Number(process.env.LIMIT)` with the variable unset), a negative number or a string used to disable the limit silently, because every `size > NaN` is false; they now throw a `RangeError` (`serve` at startup, `toWebRequest` as a rejection, `upgradeWebSocket` as a 500 from the route). `Infinity` still turns a limit off on purpose.
  
  Fragmented WebSocket messages are joined into one growing buffer instead of one object per frame. A client sending empty continuation frames could make the server hold about 35 times the bytes it sent, without bound, because empty frames never counted against `maxPayload`.
  
  `ServeCluster.close()` now cancels every pending worker respawn. When several workers died at once, only the last respawn timer was cancelled, so a worker could be forked after shutdown and keep the primary alive.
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

- 26eb247: Adapter fixes from the second review (uWS, node, Bun, edge):
  
  - `@tupik/uws`: `close()` also drops the idle keep-alive connections (a request on one of them after `close()` now fails) and ends in-flight responses with `Connection: close`. Calling it twice is safe.
  - `@tupik/uws`: a request body the app stops reading before its end closes the connection once the response is out, as `@tupik/node` does. The body limit can no longer be left unenforced on a socket that stays open.
  - `@tupik/uws`: a GET, HEAD or OPTIONS request with a body is served as bodyless (it used to answer 500 to a plain `fetch` app).
  - `@tupik/uws`: the headers of an idle stream (SSE) go out before its first chunk, as on `@tupik/node`.
  - `@tupik/node`: a GET, HEAD or OPTIONS `NodeRequest` converts to a native `Request` without its body, instead of throwing. The bodyless rule is exported as `requestHasBody`, shared with the uWS driver.
  - `@tupik/node`: a crashed cluster worker is respawned after a backoff (100 ms, doubling up to 5 s), and the primary stops respawning after 10 consecutive deaths without a listening worker.
  - `@tupik/bun`: `serveBun` forwards every other `Bun.serve` option (`tls`, `idleTimeout`, `maxRequestBodySize`...); the returned server exposes `port`.
  - `@tupik/edge`: a throwing `onError` of a queue consumer no longer aborts the rest of the batch.

### Patch Changes

- 26eb247: Adapter fixes from the review:
  
  - `@tupik/uws`: a response that fails after its status line is sent closes the connection instead of appending a second response (a 500 or 413 JSON) to the body. Parity with `@tupik/node`.
  - `@tupik/uws`: a request body the handler never reads is drained after the app answers, so `bodyLimit` still answers 413 and keep-alive stays usable.
  - `@tupik/node`: the default `onError` logs the error name only, not its message or stack, matching `@tupik/uws` and `@tupik/edge`.
  - `@tupik/node`: `NodeRequest.formData()` no longer throws on GET and HEAD requests.
  - `@tupik/node`: WebSocket frames that arrive in many reads are joined once per frame instead of on every read.
  - `@tupik/hono`: a mount without `fallthrough` no longer falls through to Hono routes when another mount of the same app enabled it.
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
- Updated dependencies [26eb247]
  - @tupik/core@1.5.0

## 1.4.1

### Patch Changes

- 42bea6e: JSON bodies on `@tupik/node` and `@tupik/uws` are read once instead of through a tee: `NodeRequest` implements the
  engine's read-once hook and keeps the bytes for later `text()`, `json()`, `body` and `clone()`. Measured with
  autocannon (64 connections) on a validated JSON POST: `@tupik/uws` went from about 15k to 24k requests per second,
  `@tupik/node` from about 10k to 13k.
- Updated dependencies [42bea6e]
  - @tupik/core@1.4.1

## 1.4.0

### Minor Changes

- 55211e9: `upgradeWebSocket` works on `@tupik/uws`, with the same contract as on `@tupik/node`: `serveUws` registers
  `ws('/*')` next to `any('/*')`, the upgrade request runs the whole app pipeline (hooks, middleware, `access`,
  validation) and only a route that returned `upgradeWebSocket(ctx, handlers, options)` gets the 101; anything else
  (401, 403, 404, 426...) is answered as plain HTTP and the connection is closed. Handlers receive the same
  `ServerWebSocket`; `maxPayload` (1009), `origin` (403), `protocols` and `idleTimeout` (per socket, 1001) behave as on
  Node, and `server.close()` closes open sockets with 1001. New `webSocket` option (`false` to opt out, or
  `{ maxPayloadLength }` for the route-wide uWS ceiling, default 16 MiB).

  `@tupik/node` exports `takeUpgrade`, `UPGRADE_STATUS` and the `AcceptedUpgrade` type for other drivers.

### Patch Changes

- Updated dependencies [55211e9]
  - @tupik/core@1.4.0

## 1.3.0

### Minor Changes

- 83882d9: New `@tupik/uws`: serve a Tupik app on uWebSockets.js (`serveUws`, `createUwsHandler`), with the same request
  handling as `@tupik/node` and about 35% more requests per second in the measured JSON routes.
  `@tupik/node` now exports `requestUrl`, the safe request URL builder both adapters use.

### Patch Changes

- Updated dependencies [83882d9]
  - @tupik/core@1.3.0

## 1.2.1

### Patch Changes

- @tupik/core@1.2.1

## 1.2.0

### Minor Changes

- `@tupik/node` upgrades WebSocket connections natively (RFC 6455, no new dependency). A route accepts the upgrade
  with `upgradeWebSocket(ctx, { open, message, close, error }, options)` after hooks, middleware and `access` ran, so
  an anonymous client gets its 401 before the handshake. Options: `maxPayload` (default 1 MiB, 1009 above it),
  `idleTimeout`, `closeTimeout`, `origin` (403 for other origins) and `protocols`. `serve` handles upgrades unless
  another `'upgrade'` listener is attached or `webSocket: false` is passed; `dispatchUpgrade` covers custom servers.
  `server.close()` sends 1001 to open sockets.

  `@tupik/edge` is verified on Deno 2.9.6 (`Deno.serve(toEdgeHandler(app))`) by a real smoke test,
  `pnpm --filter @tupik/edge smoke:deno`. Fastly is still not verified.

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
