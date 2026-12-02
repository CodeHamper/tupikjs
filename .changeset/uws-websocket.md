---
'@tupik/uws': minor
'@tupik/node': minor
---

`upgradeWebSocket` works on `@tupik/uws`, with the same contract as on `@tupik/node`: `serveUws` registers
`ws('/*')` next to `any('/*')`, the upgrade request runs the whole app pipeline (hooks, middleware, `access`,
validation) and only a route that returned `upgradeWebSocket(ctx, handlers, options)` gets the 101; anything else
(401, 403, 404, 426...) is answered as plain HTTP and the connection is closed. Handlers receive the same
`ServerWebSocket`; `maxPayload` (1009), `origin` (403), `protocols` and `idleTimeout` (per socket, 1001) behave as on
Node, and `server.close()` closes open sockets with 1001. New `webSocket` option (`false` to opt out, or
`{ maxPayloadLength }` for the route-wide uWS ceiling, default 16 MiB).

`@tupik/node` exports `takeUpgrade`, `UPGRADE_STATUS` and the `AcceptedUpgrade` type for other drivers.
