---
'create-tupik': minor
---

The `contract` and `check` scripts of new projects run `tupik contract check` with `--fail-on-weakening`, so a looser
access rule or a removed data class fails them. The generated `AGENTS.md` and skill say not to weaken a rule to make a
check pass, how to confirm that a check can fail, and which responses are not shaped. Existing projects are not
changed: add the flag to their `contract` script.
