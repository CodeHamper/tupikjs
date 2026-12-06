---
'@tupik/core': minor
---

Export `compileResponseShaper` (with the `ResponseShaper` and `ShaperOptions` types), so packages built on the core, such as `@tupik/pages`, cut page props with the same rules as API responses: undeclared fields dropped and `secret` fields never sent.

Fix: an object with `toJSON` (an ORM entity, a class instance) in a response is now cut by what `toJSON` returns. Before, it was kept whole, so undeclared fields its `toJSON` added were sent; a primitive result such as a Date's ISO string is unchanged.
