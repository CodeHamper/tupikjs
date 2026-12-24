---
'@tupik/core': minor
---

Registering a route refuses `__proto__`, `constructor` and `prototype` as the name of a parameter (`/:__proto__`) or of a
wildcard (`/*__proto__`). Before, `/:__proto__` was accepted and its value never reached `ctx.params`.

`/:constructor` and `/:prototype` did deliver their value and now throw at startup: rename the parameter, for example to
`/:constructorId`. No request path changes, only the key read from `ctx.params`.
