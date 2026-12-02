# @tupik/edge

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
