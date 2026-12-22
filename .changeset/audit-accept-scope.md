---
'@tupik/openapi': minor
---

`acceptAudit(rule, reason, scope?)` accepts a finding for part of a route's data only. `scope` takes `classes`
(`'pii'`, `'health'`) and `fields` (the paths the report shows, such as `body.email` or
`response.200.profile.diagnosis`), and a field is covered when it matches every dimension given:

```ts
tags: [acceptAudit('public-sensitive-data', 'sign-up needs the e-mail', { classes: ['pii'], fields: ['body.email'] })]
```

When the route later gains a field outside the scope, the finding reopens at its original severity and the message names
the field the acceptance does not cover. Scopes apply to `public-sensitive-data`, `sensitive-data` and
`sensitive-data-in-query`; `acceptAudit` throws for a scope on another rule. The scope is part of the route tag, so the
JSON report has an `acceptedScope` field, the text report prints `accepted: <reason> (scope: ...)`, and SARIF puts the
scope in the suppression justification.

The unscoped form is unchanged: `acceptAudit(rule, reason)` still covers the whole finding, including fields added
later. Use a scope for `pii` and `health` findings.
