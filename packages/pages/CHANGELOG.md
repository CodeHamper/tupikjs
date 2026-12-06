# @tupik/pages

## 0.1.0

### Minor Changes

- 7a080d5: Markdown gains GFM tables, lazy images, optional heading ids and a table of contents; collections expose `toc` and accept Markdown options.
  
  `createPages` accepts `redirects`, answered with 308 at runtime and written as `_redirects` by the static build, and `sitemap`, which writes `sitemap.xml` with every prerendered page.
- 7a080d5: Add per-page head and `<html>` attributes, including page styles and canonical metadata.
  
  Layouts now receive the page title, path, params and cut props as `page`.
  
  Static builds support non-HTML files through `staticPaths`, and a `_404` page becomes `404.html`.
  
  Add trailing-slash policy, global `htmlAttrs` and `head` (with `links` and `scripts`), and document the CSS-in-an-app pattern.

### Patch Changes

- @tupik/core@1.5.1
