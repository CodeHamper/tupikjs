---
'@tupik/core': minor
---

A route may set its own `bodyLimit`, higher or lower than the one of `createApp`, which stays the limit of the other
routes. `serve` of `@tupik/node` and `@tupik/uws` has a limit for every body (1 MiB by default): a higher route limit needs
`serve(app, { bodyLimit })` at least as high.
