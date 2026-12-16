---
"@tupik/node": minor
---

`serve` drains the server on `SIGTERM` and `SIGINT`.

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
