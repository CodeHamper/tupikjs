---
'@tupik/pages': patch
---

Markdown renderer:

- Reference links (`[text][label]` with `[label]: url "title"`), underlined headings (`===` and `---`), indented code blocks and entities (`&copy;`, `&#169;`, `&#x2014;`) now render as in CommonMark; HTML comments are dropped.
- Many headings with the same text no longer slow rendering down: picking a free id for each repeat is constant time (20,000 repeats went from 17 s to under 200 ms).
- `***text***` nests strong inside emphasis instead of crossing the tags, emphasis never wraps half of another tag, and link and image URLs may hold balanced parentheses such as `/wiki/Rust_(language)`.
