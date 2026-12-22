---
'@tupik/core': minor
'@tupik/node': minor
---

`serve()` runs the app's lifecycle hooks. It waits for `app.start()` (`onStartup`) before it listens, and on `SIGTERM`/`SIGINT` calls `app.stop()` (`onShutdown`) once the requests in flight are done, also in the workers of a cluster. If a startup hook fails the server does not listen and emits `'error'`, which ends the process when nobody listens for it. An app without `onStartup` hooks listens at once, as before. If you call `app.start()` or `app.stop()` yourself, the hooks still run once.

`app.start()` shares one run between concurrent calls and can be retried after a failure. `app.stop()` runs every hook even when one fails: a single failure rejects as it is, several as an `AggregateError`. New: `app.hasStartup`.
