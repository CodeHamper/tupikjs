---
'@tupik/pages': patch
---

Frontmatter is read as YAML 1.2 (core schema): nested maps and lists of objects reach the schema intact, while `yes`, `no` and dates stay strings. Explicit tags, non-string keys, `.inf`/`.nan` and more than 20 aliases are errors that name the file. A custom `render` of a content collection now receives `{ slug, data }` as its second argument, with the validated data typed from the schema.
