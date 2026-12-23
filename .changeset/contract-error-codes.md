---
'@tupik/openapi': minor
---

The contract snapshot records the error codes each route declares (`errors: ['EMAIL_TAKEN:409']`), and the diff compares
them: a code that is gone (`error-removed`) or answers another status (`error-status-changed`) is breaking, and a new one
(`error-added`) is a warning. `tupik contract check` and `tupik audit --baseline` report them like the other changes.

The snapshot stays at version 2. A baseline written before this change has no codes, so nothing is reported for them
until you write it again with `tupik contract snapshot`.
