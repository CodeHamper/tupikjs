---
'@tupik/middleware': patch
---

`idempotency` and `webhookSignature`: a store that fails after the handler ran no longer turns a success into a `500`.

Before, the client got a `500` for an operation that had taken effect, and its retry got `409` (or `503` for a webhook)
until `pendingTtlMs`. Now the store call is tried again and, if it still fails, the client gets the response of the
handler and the error is reported. A failure to release the key no longer hides the error of the handler either.

- New options in both middlewares: `storeRetries` (default 2), `storeRetryDelayMs` (default 50, doubled after each try)
  and `onStoreError(error, { operation })` (default `console.error`).
- When the store never recovers, the key stays pending: repeats answer `409`/`503` until `pendingTtlMs`, and a repeat
  after that runs the handler again. Nothing in the middleware can prevent that without the store.
