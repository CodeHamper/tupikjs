---
'@tupik/openapi': minor
---

`tupik contract check` notices a field that changed type. `string` to `integer` was reported as `no changes`, in requests
and in responses.

- New change `type-changed`, for example `BREAKING type-changed GET /users/:id (response.200.id: string -> integer)`. In a request it
  is breaking when a type is no longer accepted. In a response it is breaking when another type takes its place, and a
  warning when a type is added (a field that can now be `null`).
- The snapshot stays at version 2 and records `types` for each schema. Older baselines are read as before and types are not
  compared with them: write the baseline again with `tupik contract snapshot` to start.
- Limits such as `maxLength` and `minimum` are still not compared.

`tupik contract check --format json` prints `{ version, status, changes, weakenings }`. The exit codes are the same.
