---
'@tupik/middleware': patch
---

The `RateLimitStore` contract now states that `increment` must be one atomic step in a store shared by several
processes: it counts the hit and returns the window with it, the hit that opens a window counts as 1, and concurrent
hits each get a different count and the same `resetAt`, also at the end of a window. A store built from `get` and a
later write loses hits and lets more than `limit` requests through. The JSDoc, the README and the docs page say which
backend primitives fit and point to `rateLimitStoreContract` of `@tupik/testing`.
