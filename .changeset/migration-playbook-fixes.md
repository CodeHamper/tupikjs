---
"create-tupik": patch
---

Corrections to the `MIGRATION.md` of `--from hugo` and `--from jekyll`, and a check in the CLI.

- File names with a dot (`release-1.2.md`): the slug has to lose the dot, with a redirect from the old address. With
  `trailingSlash: 'always'` the build failed on them.
- Hugo: translations stay out of the default collection and lose the language in their slug, `.html` addresses are not in
  `sitemap.xml`, and `hugo list all` also lists future and expired pages.
- Jekyll: posts with several categories need a `[...path].tsx` route, and `/page2/` can stay as it is with `page[num].tsx`.
- A second `--from` is refused. The last one used to win without a word.
