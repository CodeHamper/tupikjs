---
'@tupik/middleware': patch
---

`webhookSignature({ store })` no longer answers `200 { duplicate: true }` to a repeat delivery whose first attempt is still running, which made providers stop retrying a delivery that had not finished.

- While the first attempt runs, a repeat answers `503 WEBHOOK_DELIVERY_IN_PROGRESS` with `Retry-After: 5`.
- After a success, repeats answer `200 { duplicate: true }` as before.
- A failed first attempt (a throw, or a 4xx or 5xx answer) releases the delivery id, so the provider's retry runs the handler. Before, only throws and 5xx did.
- A crashed attempt holds its id for `pendingTtlMs` (default 5 minutes), then the retry is processed. Entries written by earlier versions still count as done.
