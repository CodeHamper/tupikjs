---
'@tupik/testing': minor
---

`fuzz` and `tupik fuzz` reduce each failing input and give a token that sends it again.

- `FuzzFailure.minimal`: the smallest request found that still fails for the same reason (fewer fields, shorter
  strings, simpler numbers). The extra requests go out after all the cases, at most 200 per failure
  (`shrinkRuns`, `--shrink-runs`; `0` turns it off). A seed still generates the same cases.
- `FuzzFailure.replay`: a `tf1_...` token for `fuzz(app, { replay })` or `tupik fuzz <module> --replay <token>`. It
  holds the route, the kind of principal and the input, never the headers or cookies of principals and fixtures.
- `FuzzFailure.reproducible`: `false` when the request did not fail again by itself.
