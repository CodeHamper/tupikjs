---
'@tupik/openapi': minor
---

The contract snapshot now records what the JSON Schema of each slot says: property paths, required fields and enum
values, for `body`, `query`, `params`, `headers` and each declared response status. Nested objects, array items and
local `$ref`s are followed, and recursive references are expanded once per branch. Snapshots are version 2; version 1
baselines still work, and a fact that a baseline does not record is not compared.

`tupik-contract check` and `tupik scan --baseline` classify each direction. On the request side a new required field
or a removed enum value is `breaking`; on the response side a removed field is `breaking`, and a new enum value is a
warning. Three changes that used to pass silently are now breaking: a new required query parameter, a narrowed request
enum and an optional nested field that becomes required.

Upgrade note: the new facts appear once a baseline is regenerated (`tupik-contract snapshot`). Regenerate it in the same
change that adds the new schema constraints, so the review shows them.
