# @tupik/node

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
