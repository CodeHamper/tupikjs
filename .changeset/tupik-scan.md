---
"@tupik/openapi": minor
---

Add `tupik scan <module>`, a single security gate that runs the route audit, `tupik-lint` (the `security` preset by default), the strict data map check (`--data-map-config`) and the contract baseline, with text, versioned JSON and combined SARIF output. The audit gains two rules: `sensitive-data-in-query` (personal data in the query string) and `public-write` (public state-changing routes), both accepting `acceptAudit` with a reason.
