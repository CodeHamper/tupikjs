---
'@tupik/core': patch
'@tupik/node': patch
'@tupik/uws': patch
---

Requests with a body are answered faster on `@tupik/node` and `@tupik/uws`. The engine reads a JSON body straight from
the server into one buffer, and the web stream and the `Headers` of the request are only created when a handler, a hook
or a middleware asks for them. `ctx.req.body`, `text()`, `json()`, `clone()`, the body limits and the 413, 415 and 499
answers work as before.

`new NodeRequest(...)` of `@tupik/node` also takes a `BodySource` (`{ open(), read(limit) }`) as its body, for servers
that have the bytes and not a stream.
