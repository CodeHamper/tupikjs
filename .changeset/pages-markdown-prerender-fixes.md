---
"@tupik/pages": minor
---

Fix the Markdown renderer and prerender file handling:

- An escaped backtick (\`) no longer opens a code span; it renders as a literal backtick, as in CommonMark.
- Table-of-contents entries now carry the rendered heading text (typography options and inline transforms applied, transformed code spans contributing their raw code text) instead of the raw Markdown source.
- Prerender now writes an extensionless path whose response is not HTML (for example `/_headers`) as a file at its own path instead of rejecting it; HTML pages keep the directory layout.
