---
"@tupik/pages": minor
---

`tupikPages({ checkLinks: true })` checks the internal links of the prerendered pages. The build fails, before any
page is written, when an `href` that starts with `/` or `#` names a page the build did not write or an `id` the
target page does not have; the error lists each `page -> href` once. Other origins, relative links and links to
assets are not checked. Off by default; when on, the prerendered files stay in memory until the check passes. The
check is also exported from `@tupik/pages` as `checkLinks(files, options?)`.

`defineCollection({ llms: true })` together with `tupikPages({ llms: true })` writes llms files after the prerender:
`llms.txt` (one line per entry with its title, link and description), `llms-full.txt` (every Markdown body) and one
`llms/<base>/<slug>.md` per entry. Both options are off by default, and either one alone writes nothing.
`llms: { base }` on the collection sets the prefix of its links; `llmsFiles(entries)` is exported from
`@tupik/pages/content`.

`islandNameOf` gives an island in a subfolder a name of its own: `islands/admin/UserTable.tsx` is `admin-UserTable`,
while a file directly in `islands/` keeps its file name; `hydrateIslands` rejects when two files derive the same name,
naming both. An app that already globs subfolders must pass the prefixed name to `island()`: until then the island
stays static and the console names it. `tupikPages({ preloadIslands: true })` writes a `<link rel="modulepreload">`
into each prerendered page for the chunks of its islands and what they import; off by default.

`fieldProps(schema, field)` reads the input attributes of a form field (`type`, `required`, length, range, `pattern`,
`options`) from the JSON Schema of the schema, and `enhanceForms(root, schema)` validates the forms in the browser
before the post, marking the invalid fields; the action still validates on the server.

`reportErrors({ dsn })`, from `@tupik/pages/client` and the index, posts the uncaught errors and the unhandled
rejections of the page to an error collector, as the JSON event of the common error SDKs, authenticated by the public
key of the DSN; nothing is installed unless it is called, and `errorEndpoint(dsn, endpoint?)` gives the address.

Fix `smartypants` so quotes, dashes and ellipses right after a code span, and quotes right after an emphasis opener,
are educated.
