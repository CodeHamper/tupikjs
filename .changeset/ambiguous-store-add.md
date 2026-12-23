---
'@tupik/middleware': patch
---

`idempotency` and `webhookSignature`: a store call that wrote the pending entry and then lost its answer (a timeout, a
dropped connection) no longer blocks the key.

The first `add` is tried again. If the retry is refused, the stored entry says which attempt wrote it: when it is this
very attempt, the handler runs; otherwise the request is answered as a repeat. When every try fails, the request answers
`500` without running the handler, and the middleware tries to free the key so that the next attempt does not wait for
`pendingTtlMs`.
