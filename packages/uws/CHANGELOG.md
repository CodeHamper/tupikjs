# @tupik/uws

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
- Updated dependencies [55211e9]
  - @tupik/core@1.4.0
  - @tupik/node@1.4.0

## 1.3.0

### Minor Changes

- 83882d9: New `@tupik/uws`: serve a Tupik app on uWebSockets.js (`serveUws`, `createUwsHandler`), with the same request
  handling as `@tupik/node` and about 35% more requests per second in the measured JSON routes.
  `@tupik/node` now exports `requestUrl`, the safe request URL builder both adapters use.

### Patch Changes

- Updated dependencies [83882d9]
- Updated dependencies [83882d9]
  - @tupik/core@1.3.0
  - @tupik/node@1.3.0
