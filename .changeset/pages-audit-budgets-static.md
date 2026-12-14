---
"@tupik/pages": minor
---

Three additions to the Vite plugin, all about what a build can prove.

**Audit manifest**

- Every build that prerenders writes `dist/tupik-pages.json`: per page route, its `access` rule, the data classes
  of its props, the forms it takes (`action` and named `actions`, with the classes of each input) and the islands
  the build rendered, with the classified props fields each island received. The file has a stable order and no
  dates.
- `tupikPages({ audit: { failOnClassifiedIslandProps: true } })` fails when a field classified `pii` or `health` is
  passed to an island, whose props are public JSON in the HTML: the build lists every case after the prerender,
  and the dev server answers such a page with a 500 that names the island and the field. Without the option the
  cases are only listed in the manifest.

**Bytes per route and budgets**

- After the prerender the build prints the `html`, `css` and `js` bytes of every route (not compressed, the
  largest page of a route with parameters). A page without islands shows `0 B` of JavaScript.
- `tupikPages({ budgets: { html, css, js } })` fails the build when a prerendered page is over a budget, naming the
  page, its route and the kind.

**`target: 'static'`**

- The build fails listing the pages that do not declare `prerender`, and the prerendered pages that take a form
  post. After the prerender `dist/server` is removed, so `dist/client` is the whole site.
- `prerender` now defaults to on for every target except `workers` (it was on only for `node`, the only other
  target until now).

Schemas in the tests and in the README: the `zod` suite stays, and the same paths (collections, data, page props,
form actions) are now also covered with `@tupik/schema/builders`.
