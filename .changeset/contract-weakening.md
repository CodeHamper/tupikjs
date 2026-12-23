---
'@tupik/openapi': minor
---

`tupik contract check` reports the protections that got weaker than the baseline, and `--fail-on-weakening` makes them
fail. Changing `owner` to `'public'` or removing the `secret` class of a field breaks no client, so
`--fail-on-breaking` let both pass.

- One `WEAKENED` line for each: a looser access rule, a field that stays and loses or lowers its data class, a request
  part without its schema, a route without its response schema, a response whose undeclared fields are not cut any
  more, a rate limit that is gone. A removed route, a removed field and a stricter rule are not reported.
- `tupik audit` and `tupik scan` with `--baseline` have the new rule `security-weakened` (warning) and take
  `--fail-on-weakening` too. A run with `--fail-on warning` can now fail on a removed data class.
- New exports: `detectWeakenings`, `formatWeakenings`, `hasWeakenings`, the types `ContractWeakening` and
  `ContractWeakeningKind`, and the `rateLimitTag` option of `snapshotContract`.
- The snapshot stays at version 2 and also records `unshaped`, `rateLimited` and, for schemas without a JSON Schema,
  `fields`. Older baselines, version 1 included, are read as before and the facts they lack are not compared. Write the
  baseline again with `tupik contract snapshot` to cover the rate limit and the response shaping.

Without the flag, exit codes do not change and `--fail-on-breaking` means what it meant.
