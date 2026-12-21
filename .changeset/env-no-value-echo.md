---
'@tupik/env': patch
---

Environment errors never show a received value. A schema from another library (Valibot, Zod, ArkType) may quote the value it rejected in its message, so `defineEnv` now reports `invalid value (schema "<vendor>"); the value is not shown` for it, with the variable name and the path. The messages of this package's own builders (`number()`, `url()`, `oneOf()`...) are unchanged, because they name no value. Parsing errors, `safeParse` and the Workers `withEnv` log all follow the same rule.
