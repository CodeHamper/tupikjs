---
'@tupik/pages': patch
'@tupik/ui': patch
---

Syntax highlighting with no dependency. `@tupik/pages/highlight` exports `highlight(code, language)`, `canHighlight` and `HIGHLIGHT_LANGUAGES`: a small linear lexer per language (Rust, TypeScript and JavaScript, Bash, TOML, YAML, JSON, HTML, CSS, Python, Go, SQL) that wraps tokens in `<span class="tok-*">`. Markdown takes `highlight: true` to color fenced code and mark `data-language` on `<pre>`. `@tupik/ui` styles the `tok-*` classes with new `--tk-code-*` tokens for both themes.
