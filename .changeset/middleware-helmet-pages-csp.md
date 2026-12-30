---
'@tupik/middleware': patch
---

Docs only: document how `helmet()`'s default Content-Security-Policy interacts with `@tupik/pages`. The default policy blocks the inline `<style>` blocks and inline scripts of the Pages default document; the README and the helmet docs page now show a `contentSecurityPolicy` that adds `INLINE_STYLE_HASHES` to `style-src`, explain `prefetchRules: 'header'` or `'inline-speculation-rules'` for the speculation rules, the hashes `consentGate()` and inline `head.scripts` need, and that `createPages` validates only the CSP in its own `headers` option, not headers a middleware adds at runtime. No runtime change.
