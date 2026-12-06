---
'@tupik/uws': patch
'@tupik/node': minor
'@tupik/bun': minor
'@tupik/edge': patch
---

Adapter fixes from the second review (uWS, node, Bun, edge):

- `@tupik/uws`: `close()` also drops the idle keep-alive connections (a request on one of them after `close()` now fails) and ends in-flight responses with `Connection: close`. Calling it twice is safe.
- `@tupik/uws`: a request body the app stops reading before its end closes the connection once the response is out, as `@tupik/node` does. The body limit can no longer be left unenforced on a socket that stays open.
- `@tupik/uws`: a GET, HEAD or OPTIONS request with a body is served as bodyless (it used to answer 500 to a plain `fetch` app).
- `@tupik/uws`: the headers of an idle stream (SSE) go out before its first chunk, as on `@tupik/node`.
- `@tupik/node`: a GET, HEAD or OPTIONS `NodeRequest` converts to a native `Request` without its body, instead of throwing. The bodyless rule is exported as `requestHasBody`, shared with the uWS driver.
- `@tupik/node`: a crashed cluster worker is respawned after a backoff (100 ms, doubling up to 5 s), and the primary stops respawning after 10 consecutive deaths without a listening worker.
- `@tupik/bun`: `serveBun` forwards every other `Bun.serve` option (`tls`, `idleTimeout`, `maxRequestBodySize`...); the returned server exposes `port`.
- `@tupik/edge`: a throwing `onError` of a queue consumer no longer aborts the rest of the batch.
