---
'@tupik/pages': patch
---

Add a `headers` option to `createPages` for security headers. The app adds them to every response it renders, and the static build writes them to `_headers`. Add `prefetchRules: 'header'` to serve the speculation rules as `/speculation-rules.json` and announce them with a `Speculation-Rules` header, so prefetch works under a strict `script-src`.
