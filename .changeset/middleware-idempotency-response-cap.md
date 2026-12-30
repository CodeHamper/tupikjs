---
'@tupik/middleware': patch
---

`idempotency()` no longer buffers a whole response to check it against `maxBytes`. The copy it stores is read in
chunks and reading stops as soon as it passes `maxBytes` (or is skipped when `content-length` is already larger);
the key is released, nothing is stored, and the client still gets the whole body. Responses within `maxBytes` are
stored and replayed as before.
