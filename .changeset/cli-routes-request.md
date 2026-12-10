---
'@tupik/openapi': patch
'create-tupik': patch
---

`tupik routes` lists every route with its access rule, auth level, sensitive data and tags, and `tupik request` calls the app in process (no server, no port) and prints `{ status, headers, body }` as JSON. New projects get `npm run routes` and `npm run request`, and their AGENTS.md tells agents to use them. A module written `src/app.ts` (as the generated scripts do) now loads as a file instead of failing as a package name.
