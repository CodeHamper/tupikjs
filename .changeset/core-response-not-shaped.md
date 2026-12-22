---
'@tupik/core': minor
---

`RouteMeta.unshaped` lists the declared response statuses whose schema exposes no field list (a Standard Schema without `jsonSchema`, `schemaConverter` or `classify(..., { fields })`): undeclared fields are sent there. With `createApp({ dev: true })` the app warns about them at registration, and about a success status that has no response schema when a handler first answers it. `compileResponseShaper` accepts `onUnshaped`.
