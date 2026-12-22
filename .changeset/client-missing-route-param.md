---
'@tupik/client': patch
---

A route param without a value stops the call before any request is sent. Previously a route called without `params` (`client.get('/users/:id')`) sent the literal `/users/:id`, and `null` or `''` produced an empty segment. Now `undefined`, `null` and `''` (plain or wildcard params) throw `Missing route param: <name> (<METHOD> <path>): <reason>`, naming the param, the method and the route. The `Missing route param` prefix of the earlier message is kept.
