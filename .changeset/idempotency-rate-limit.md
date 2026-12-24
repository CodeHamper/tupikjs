---
'@tupik/middleware': patch
---

`idempotency`: a replay no longer carries the `ratelimit` and `ratelimit-*` headers of the first response. Behind
`rateLimit` it has the current values, because the limiter counts the replay too. Entries stored by an earlier version are
replayed without them as well.
