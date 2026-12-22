---
'@tupik/core': minor
---

`createApp({ middlewareFirst: true })` runs the app middleware (`app.use`) before the engine decodes path parameters, reads the body and validates the input, so a request refused with 400, 413 or 415 passes through CORS, logging and rate limiting. Off by default: without it nothing changes, and such a request still runs no middleware.
