---
'@tupik/testing': patch
---

`tupik-fuzz` (and `tupik fuzz`) refuses an unknown option with exit 2, like the `@tupik/openapi` commands, instead of ignoring it: a misspelled `--principals` no longer runs the fuzzer anonymously and passes.
