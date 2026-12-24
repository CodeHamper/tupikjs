---
'@tupik/core': patch
---

Registering a route refuses `__proto__` as the name of a parameter (`/:__proto__`) or of a wildcard (`/*__proto__`), with
an error that names the route. Before, the route was accepted and the value never reached `ctx.params`. Every other name
works as before, and request paths are not affected.
