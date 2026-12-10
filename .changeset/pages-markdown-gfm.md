---
'@tupik/pages': patch
---

The built-in Markdown renderer covers CommonMark and GFM with no other package: nested and loose lists, task lists, strikethrough, footnotes, `<https://...>` and bare URLs, backslash escapes, hard breaks, thematic breaks, tilde and longer fences, and a `title` on fenced code (`<pre data-language data-title>`). `html: ['details', 'summary', ...]` allows safe elements, rebuilt with safe attributes and always closed; `slugs: 'github'` gives the heading ids of GitHub, Astro and rehype-slug. Output is checked against micromark and every scan stays linear on hostile input.
