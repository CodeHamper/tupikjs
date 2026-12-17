---
"@tupik/env": minor
---

`publicEnv(definition, env, keys)` returns the listed variables of a parsed env as a plain object for the browser: the body of a `/config.json` route or the props of an island, read at runtime so one build can be promoted from staging to production. Only the names listed are copied; a `secret()`, a binding, a name `defineEnv` does not declare or a value that is not a string, a number or a boolean throws, naming the variable and never its value. New type: `PublicEnv`.
