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
- `checkLinks` and `canonicalPath` take linear time on any input; what they accept is the same.
