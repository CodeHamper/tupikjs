---
'@tupik/openapi': patch
---

`generateOpenApiDocument` now throws when `securitySchemes` has several entries, no `securityScheme` is set and a
route takes its security from `access` and the document has no `security`, instead of leaving that route without
`security` (which documented it as anonymous). With a document-level `security`, that route still gets no `security`
of its own and inherits it. With no scheme at all, routes still get no `security`, and an unknown `securityScheme` is
still rejected. A public route (`auth: 'none'`) now always gets `security: []`: `routeSecurity` overrides what `access`
derives but can no longer add a requirement to a public route, so a public route whose custom `routeSecurity` returned
a requirement before now gets `[]` instead. `snapshotContract` records security by the same rule.
