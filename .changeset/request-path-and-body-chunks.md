---
'@tupik/core': patch
---

A path-only request target, as Bun passes it when the request has no usable `Host` header, is routed by its path.
A leading `//` is no longer read as an authority, so `//secret` no longer reaches the route `/secret`, and a `://`
in the query no longer moves the path. Request bodies read by the engine keep their memory near the body size: a body
sent in very small transfer chunks used to keep one object per chunk until the limit was checked, which could use
hundreds of megabytes for a body within the limit.
