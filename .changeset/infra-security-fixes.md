---
'@tupik/infra': patch
---

Redaction now matches keys ignoring case, `-` and `_`, and by the last segment of a dotted key, so `accessToken`, `API_KEY`, `headers.authorization` or the OpenTelemetry attribute `http.request.header.x-forwarded-for` no longer slip past `DEFAULT_REDACT_KEYS` and `IP_LOG_KEYS`. Extra `redact` keys are matched the same way. `DEFAULT_REDACT_KEYS` also lists `x-access-token`, `passwd`, `access_token`, `refresh_token`, `id_token`, `client_secret`, `api_key` and `private_key`, and `IP_LOG_KEYS` lists `true-client-ip` and `x-client-ip`. Any key containing `authorization`, `token`, `secret`, `signature`, `passw`, `session`, `apikey`, `cookie`, `csrf` or `xsrf` is now redacted as well (for example `sessionId`, `webhookSignature`, `githubTokenRaw`); bare `auth` is not used, so `author` and `authenticated` stay readable. Logs and span attributes may show more `[redacted]` values than before.

A value under an IP key that is not a string is no longer written raw: arrays are masked per item and any other value becomes `[redacted]`.

A `__proto__` key in logged data (for example from `JSON.parse`) stays an own, redacted field instead of becoming the prototype of the copy.

`createMemoryStorage` now sweeps expired entries during writes (amortized O(1)), so keys written with a TTL and never read again no longer grow the map without bound.
