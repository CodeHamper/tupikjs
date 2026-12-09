---
'@tupik/pages': patch
---

Add `createPages({ htmlFiles: 'file' })`, which writes each prerendered page as `<path>.html` (so `/about` is `about.html`, for hosts without `html_handling` such as Cloudflare Pages). `withStatic` serves either layout. Script files accept `async` and `crossorigin`.
