---
"@tupik/pages": minor
---

`tupikPages({ checkLinks: true })` checks the internal links of the prerendered pages. The build fails, before any
page is written, when an `href` that starts with `/` or `#` names a page the build did not write or an `id` the
target page does not have; the error lists each `page -> href` once. Other origins, relative links and links to
assets are not checked. Off by default; when on, the prerendered files stay in memory until the check passes. The
check is also exported from `@tupik/pages` as `checkLinks(files, options?)`.
