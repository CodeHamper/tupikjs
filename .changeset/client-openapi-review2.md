---
'@tupik/client': patch
'@tupik/openapi': minor
---

Second review of the client and the OpenAPI helpers:

- `@tupik/client`: a `*name` or bare `*` wildcard in a path is interpolated from `params`, encoded per segment; `.` and `..` segments and missing params throw. Inherited object members (`params.toString`) are not read as values.
- `@tupik/client`: a retry whose failed response body cannot be cancelled still retries.
- `@tupik/client`: `GET` and `HEAD` calls take no `body` in the types, matching the runtime.
- `@tupik/client`: WebSocket reconnect: a listener that throws no longer skips the reconnect, a duplicate `close` no longer leaves a timer that reopens the socket after `close()`, and delays are validated (NaN and negative throw `RangeError`) and floored at 100 ms, as SSE already was.
- `@tupik/client`: `connectSse` validates `reconnect.delayMs` and `maxAttempts` the same way.
- `@tupik/client`: `streamSse` accepts CR-only and CRLF line endings (a CRLF split across chunks counts once), and `id`/`retry` persist across the events that follow them, as the WHATWG spec requires. Events carry the last `id` and `retry` seen.
- `@tupik/openapi`: `snapshotContract` records a route that inherits the document-level security as `(inherited)` instead of `[]`, and `[]` only for no auth. The diff no longer reports a change against a snapshot taken without a resolver. Baselines taken before this change show one `security-changed` for each inherited route: regenerate them once.
- `@tupik/openapi`: `buildDataMap` reports config keys (`METHOD /path`) that match no route as `unmatchedConfig`, shown in the Markdown and JSON report.
