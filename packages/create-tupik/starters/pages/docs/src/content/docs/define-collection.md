---
title: defineCollection
description: Options and methods of defineCollection, the function that loads Markdown files with checked frontmatter.
section: Reference
order: 2
updated: 2026-12-09
internalNotes: "INTERNAL_NOTE_NOT_PUBLIC: link the custom renderer example once the sanitizer is part of the starter."
---

`defineCollection` reads Markdown files, checks each file's frontmatter against a schema and renders the body. It is
exported from `@tupik/pages/content`.

## Options

| Option | Type | Notes |
| --- | --- | --- |
| `schema` | a Standard Schema v1 schema | The frontmatter. Only the fields it lists reach `data`. |
| `files` | `import.meta.glob(..., { eager: true, query: '?raw', import: 'default' })` | The raw text of each file, keyed by path. |
| `unknownFields` | `'error'` or `'strip'` | `'error'` stops the build on an undeclared field. |
| `drafts` | boolean | Keeps entries marked `draft: true`. Off by default. |
| `render` | `(body, { slug, data }) => string or { html, toc }` | A custom renderer. It must sanitize its own HTML. |
| `markdown` | `{ headingIds }` | Options of the built-in renderer. |

## Methods

| Method | Returns |
| --- | --- |
| `all()` | Every entry. Sorted by `date` when the schema has one, otherwise by slug. |
| `get(slug)` | The entry, or `undefined`. |

Each entry has `slug`, `data` (the cut frontmatter), `body` (the Markdown without the frontmatter, raw text), `html` and
`toc` (the headings with their ids, used for "On this page").

## Frontmatter rules

YAML 1.2 is read with the core schema. Dates such as `2026-12-09` stay strings, and `yes` and `no` stay strings too.
Explicit tags, non-string keys and more than 20 aliases are refused. A `secret` field in the schema never reaches
`data`, so a value that must stay private can live in the frontmatter safely.

## Renderer

The built-in renderer covers headings, emphasis, inline and fenced code, links, images, lists, blockquotes and tables. Raw
HTML is always escaped, and links accept only `http`, `https`, `mailto`, `#` and relative paths. Use a custom `render`
only when you need a plugin, and then sanitize its output.
