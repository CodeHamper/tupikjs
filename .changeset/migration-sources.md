---
'create-tupik': minor
---

`--from` takes three more sources: `hugo`, `jekyll` and `next`, next to `astro`.

- Each one writes the Pages starter and its own `MIGRATION.md`: mapping tables and a `TODO(migration)` checkbox for each
  piece of work, from content and routes to redirects, SEO, the feed and the final checks.
- As with `astro`, the CLI does not read the old project and converts no file. The scaffold of `--from astro` is unchanged.
