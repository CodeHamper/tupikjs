---
'@tupik/pages': minor
---

`robots.txt` and an opt-in SEO audit for the static build. Nothing changes without the new options.

- `createPages({ robots })` writes `robots.txt`: one group per rule (`userAgent`, `allow`, `disallow`) and the `Sitemap` line of
  `robots.origin` or `sitemap.origin`. Invalid tokens, paths and origins throw at startup. `robotsFile(origin, options)`
  returns the same file, and `AI_CRAWLERS` lists known tokens of AI crawlers (`training`, `search`) for the rules that want them.
- `tupikPages({ seo: true })` audits the prerendered pages and prints the findings: title, description, language, headings, `alt`,
  canonical, Open Graph, JSON-LD, internal links and placeholder text. `seo: { failOn: 'error' | 'warning' }` also fails the
  build, before any page is written; `rules` and `exclude` adjust it. `auditSeo(files, options)` runs it over any `StaticFile` list.
- `jsonLdGraph(nodes)` builds one schema.org `@graph` for `PageHead.jsonLd` and refuses a missing or repeated `@id`.
- `checkLinks`, `canonicalPath` and the output path of a page take linear time on any input. The last two give the same results.
- `checkLinks` now reads the markup as a browser does, so a page with unusual or broken markup may get a different result:
  - the first of a repeated attribute counts: in `<i id="a" id="b">` the id is `a`, and a link to `#b` is broken;
  - tags in the text of `<textarea>` and `<title>`, in CDATA inside a drawing and in `<!...>` or `</ ...>` are not links or ids;
  - a comment, `<script>`, `<style>`, `<textarea>`, `<title>` or quoted value that never ends takes the rest of the page;
  - `<!-->` is a whole comment, so what follows it is read;
  - `<style/>` and `<script/>` in the HTML of a `<foreignObject>` stay open, as anywhere in HTML;
  - a value without quotes may have a quote inside: `href=/a"b` is the link `/a"b`.
