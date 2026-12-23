---
'@tupik/core': patch
---

A route that the router refuses for its own pattern (a repeated parameter, or a parameter or wildcard name that is not
valid) no longer leaves its first segments in the tree. After `/:a/:a` was refused, registering `/:b` threw a conflict
with a route that did not exist.
