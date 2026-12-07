# @tupik/pages

## 0.2.0

### Minor Changes

- 357f388: Support literal affixes around a parameter in a file name (`[slug].md`, `[slug].pt-BR.md`, `og-[id].png`), dispatching between files that share a router pattern and filling the suffix during prerender. Layouts can now contribute `<head>` tags with `defineLayout(Component, { head })`, merged global → outer layouts → inner layouts → page.
  
  Heads are stricter and merge predictably: `<html>` attribute names starting with `on` are refused everywhere (they would run as inline script), links are deduplicated by `rel` and `href` with the later one replacing in place, and prerendering refuses `.`/`..`/empty parameter values and validates paths before fetching.

### Patch Changes

- @tupik/core@1.5.2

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
