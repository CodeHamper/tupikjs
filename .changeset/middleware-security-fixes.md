---
'@tupik/middleware': patch
---

`logger({ includeHeaders: true })` and `errorReporter` now redact every request header whose name looks like a credential (it contains `auth`, `token`, `secret`, `signature`, `passw`, `session`, `api-key`, `cookie`, `csrf` or `xsrf`). Before, only the exact default list was redacted, so webhook secrets such as `asaas-access-token`, signatures such as `x-hub-signature-256` and custom auth headers reached the log or the error collector in clear.

`idempotency` now fingerprints the query string together with the body. Reusing a key on the same path with other query parameters answers `422 IDEMPOTENCY_KEY_REUSED` instead of replaying the first response.

`apiKey` refuses a record whose `expiresAt` is present but not a number later than now (for example `NaN` from a failed parse), so a bad expiry fails closed instead of never expiring.

`verifyJwt` and the `jwt` middleware refuse tokens with a `crit` header, as RFC 7515 requires when no listed extension is understood.
