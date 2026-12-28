---
"create-tupik": patch
---

Corrections to the `MIGRATION.md` of `--from hugo` and `--from jekyll`.

- Hugo: only the dots of the last segment of an address become `-`. `release-1.2.md` and `release-1.2/index.md` are `release-1-2`, and
  `v1.2/install.md` keeps `v1.2/install`. The command that lists the names to check also lists folders.
  The page of a section in a folder with a dot (`v1.2/_index.md`) is written as `v1-2`, with a redirect from its old address.
- Jekyll: the redirect of `/page2/` goes to `/page/2/` with `trailingSlash: 'always'`. The example without the final `/` redirected twice.
