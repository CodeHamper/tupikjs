---
'@tupik/uws': patch
'@tupik/node': patch
'@tupik/hono': patch
---

Adapter fixes from the review:

- `@tupik/uws`: a response that fails after its status line is sent closes the connection instead of appending a second response (a 500 or 413 JSON) to the body. Parity with `@tupik/node`.
- `@tupik/uws`: a request body the handler never reads is drained after the app answers, so `bodyLimit` still answers 413 and keep-alive stays usable.
- `@tupik/node`: the default `onError` logs the error name only, not its message or stack, matching `@tupik/uws` and `@tupik/edge`.
- `@tupik/node`: `NodeRequest.formData()` no longer throws on GET and HEAD requests.
- `@tupik/node`: WebSocket frames that arrive in many reads are joined once per frame instead of on every read.
- `@tupik/hono`: a mount without `fallthrough` no longer falls through to Hono routes when another mount of the same app enabled it.
