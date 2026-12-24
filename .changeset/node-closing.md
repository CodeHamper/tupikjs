---
'@tupik/node': minor
---

`serve` has three new options, all off by default. `return503OnClosing: true` answers 503 (code `HTTP_ERROR`), without
running the app, to a request or a WebSocket upgrade that arrives on an open connection while the server closes, and
sends `Connection: close` with the answers of the requests in flight, unless the handler set that header itself.

`connectionTimeout` (`server.timeout`) destroys a socket without traffic for that many milliseconds; while a keep-alive
socket waits for its next request, `keepAliveTimeout` applies instead, unless it is 0. `maxRequestsPerSocket` limits the
requests served on one keep-alive socket. The two limits throw a `RangeError` at startup unless they are integers of 0 or
more.
