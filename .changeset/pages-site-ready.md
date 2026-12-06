---
'@tupik/pages': minor
---

Add per-page head and `<html>` attributes, including page styles and canonical metadata.

Layouts now receive the page title, path, params and cut props as `page`.

Static builds support non-HTML files through `staticPaths`, and a `_404` page becomes `404.html`.

Add trailing-slash policy, global `htmlAttrs` and `head` (with `links` and `scripts`), and document the CSS-in-an-app pattern.
