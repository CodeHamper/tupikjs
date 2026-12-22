---
'@tupik/openapi': minor
---

The audit has two new rules, both warnings, so `tupik audit`, `tupik scan` and `auditApp` report more findings than before.

- `idempotency-without-principal` (warning): an authenticated route whose `idempotency()` has no `principal` shares
  replayed responses between callers that send the same key. On a public route the finding is a note, because anyone can
  call that route anyway. `principal: false` states the decision and clears the finding; `acceptAudit` accepts it too.
- `response-not-shaped` (warning): a declared response status whose schema has no field list is sent as is by the core
  (undeclared fields are not removed). `classify(schema, classes, { fields })`, a JSON Schema with properties, or a
  `schemaConverter` given to the audit clears it. A route that declares no response schema at all is a note, because the
  audit cannot tell whether its handler returns data.

Upgrade note: a CI step that runs `tupik audit --fail-on warning` or `tupik scan --fail-on warning` can start to fail on
these warnings. Either give the fields a shape, state the decision with `principal: false` or `acceptAudit`, or lower the
gate to `error`. Responses that carry no body (1xx, 204, 205, 304) are not checked.
