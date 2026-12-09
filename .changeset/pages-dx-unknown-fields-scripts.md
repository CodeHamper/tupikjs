---
'@tupik/pages': patch
'@tupik/ui': patch
---

`@tupik/pages`: `defineCollection` takes `unknownFields: 'error' | 'strip'`. With `'error'`, a frontmatter field the schema does not declare throws at startup, naming the file and the field; the default is `'error'` in dev and `'strip'` otherwise, so production builds keep working. `draft` is never reported.

A custom `render` in `defineCollection` may return `{ html, toc }` as well as a string, so the table of contents can come from your own Markdown pipeline. The README documents a synchronous remark/rehype example and the sanitizing duty that comes with a custom renderer.

Page and layout heads accept `scripts` as `{ src, type?: 'module' }` files whose `src` is a path on the site starting with `/` (not `//`). Inline scripts stay in the global `createPages({ head })`, which is now typed as `GlobalHead`; page and layout heads reject them at compile time and at runtime. Scripts from the global head, layouts and the page accumulate in that order.

`@tupik/ui`: the README gains a versioning and stability section.
