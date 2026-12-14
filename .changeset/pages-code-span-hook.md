---
"@tupik/pages": minor
---

Add `transformCodeSpan` to the Markdown renderer and let a collection's `markdown` be a function of the entry.

`transformCodeSpan(code, context)` replaces an inline code span with your own HTML (called once per span, in document order, with the code as written and the same context `transformInline` gets; `undefined` keeps the default `<code>…</code>`, fenced blocks never reach it, and the span's plain text stays the code as written). The returned HTML is inserted verbatim, so it is trusted like a custom `render`.

`defineCollection({ markdown })` now also accepts a function of `{ slug, data, path }`, resolved once per entry, so the options — including a `transformCodeSpan` dictionary — can come from the frontmatter itself. This covers plugins that rewrite inline code (for example a pronunciation span around each word) without a unified/remark pipeline.
