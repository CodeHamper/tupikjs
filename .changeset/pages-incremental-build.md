---
"@tupik/pages": minor
---

Opt-in incremental prerender: `tupikPages({ incremental: true })` (or the path of the cache folder) keeps the pages of the last build and reuses the ones that did not change.

- A page takes part by declaring `definePage({ prerenderKey })`: a string, or a function of the parameter set, that changes whenever what the page shows changes. A page without a key always renders; a path is never reused for its address alone.
- A stored page is reused only by a build with the same fingerprint (every file of the server bundle, the client manifest, the lock file, the version of `@tupik/pages`, the Node.js version and the base path) and only while its stored body matches its hash. So a change to code, options or content the bundle imports renders every page, and the key decides page by page only for data read from outside the bundle.
- A reused page is the same bytes as a rendered one for `checkLinks`, `budgets`, the audit manifest and `preloadIslands`. A cache that is missing, damaged or from another fingerprint falls back to a full render, and a failed build keeps the cache of the last one that passed.

New exported type: `PrerenderKey`. `PrerenderTarget` gained the optional `key`.
