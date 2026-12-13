---
"@tupik/pages": minor
---

Pass a context to the Markdown `transformInline` callback: `(source, { path, slug, heading, seen })`. `path` and `slug` come from the new `path`/`slug` Markdown options, and `defineCollection` sets them per entry (the file's key in `files` and its slug); `heading` is true for a heading's text; `seen` is a `Set` shared by every call of one document, for acting on the first mention only. One-argument callbacks keep working, and output without a transform is unchanged.
