---
"@tupik/pages": minor
---

Add `smartypants` and `transformInline` options to the Markdown renderer: educate quotes, dashes and ellipses in prose (with `{ dashes: false }` to keep `--`/`---` as written), and rewrite each inline source before link parsing so consumers can linkify terms without a remark/rehype pipeline. Code spans, URLs, link destinations and footnote labels are untouched.
