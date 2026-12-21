---
'@tupik/core': minor
'@tupik/schema': minor
'@tupik/node': minor
'@tupik/uws': minor
'@tupik/middleware': minor
---

`createApp({ errorFormat: 'problem' })` answers every engine error as RFC 9457 `application/problem+json` with `{ status, title, code }`: unknown route (404), wrong method (405), body limit (413), media type (415), invalid JSON, malformed parameter, `HttpError` and 500. The Node and uWebSockets.js drivers and the middleware that answered `{ code, message }` (`rateLimit`, `jwt`, `csrf`) follow the same option. The default stays `{ code, message }`.

Validation errors now carry `code: 'VALIDATION_ERROR'`. The problem `type` URIs of validation and of the middleware point to `tupik.org`, the project site, instead of `tupik.dev`; a client that compares `type` must use the new value, or `code`.
