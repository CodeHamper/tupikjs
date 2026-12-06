---
"@tupik/client": patch
"@tupik/openapi": patch
---

Review fixes. `@tupik/client`: `connectSse` releases the response body before it throws on an HTTP error or a non event-stream response; a `retry:` value is honoured only when it is all digits and reconnect delays are kept between 100 ms and the timer maximum (a `retry: 0` no longer busy-loops); a throwing WebSocket constructor during reconnect is reported to `error` listeners and retried instead of crashing the process; a body passed to `GET` or `HEAD` is refused instead of silently dropped. `@tupik/openapi`: named wildcards (`/files/*path`) become `{path}` path parameters; `Accept`, `Content-Type` and `Authorization` are no longer emitted as header parameters; public routes declare `security: []`, so the document-level requirement does not reach them; `defineSubjectRequests` refuses `access: { auth: 'optional' }`; `parseDataMapConfig` rejects `routes` keys that are not `METHOD /path`; CLI errors and usage go to stderr (new `stderr` option, default `console.error`) so stdout stays clean for piped output.
