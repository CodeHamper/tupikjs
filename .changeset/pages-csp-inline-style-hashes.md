---
'@tupik/pages': minor
---

Export `INLINE_STYLE_CSS` and `INLINE_STYLE_HASHES`: the exact CSS of the two inline `<style>` blocks the default
document writes (`island`, on every page, and `viewTransition`, when `viewTransitions` is on) and their SHA-256 CSP
source expressions, to put in `style-src` or `style-src-elem`. When the default document is used, `createPages` now
checks a `headers` Content-Security-Policy and throws if its `style-src-elem`, `style-src` or `default-src` would block
those styles, naming the missing hash or hashes. The public API has no breaking change: a site without a CSP, a policy
that allows the styles and a custom `document` behave as before. A `headers` policy that already blocked them (for
example a bare `default-src 'self'`, under which islands lost `display: contents`) now fails at startup until the hash
is added.
