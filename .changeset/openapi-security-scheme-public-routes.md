---
'@tupik/openapi': patch
---

`generateOpenApiDocument` now throws when `securitySchemes` has several entries, no `securityScheme` is set and a
route takes its security from `access`, instead of leaving that route without `security` (which documented it as
anonymous). With no scheme at all, routes still get no `security`, and an unknown `securityScheme` is still rejected. A
public route (`auth: 'none'`) now always gets `security: []`: `routeSecurity` overrides what `access` derives but can no
longer add a requirement to a public route. `snapshotContract` records security by the same rule.
