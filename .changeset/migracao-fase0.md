---
"@tupik/pages": minor
"create-tupik": patch
---

Migration quick wins for sites coming from existing frameworks.

**Markdown**

- Fix: emphasis now pairs across the line breaks of one paragraph and around links, as in CommonMark.
  `**bold over\ntwo lines**` and `**see [the docs](/docs) here**` used to stay as literal asterisks. A `*`, `_` or
  `~~` next to whitespace on its inner side is text, so `2 * 3` never opens emphasis. Scans stay linear.
- `linkAttributes` option: add `class`, `target: '_blank'`, `rel` and `hreflang` to the links written as
  `[text](url)` or `[text][label]`. The list is closed, values are escaped, and `rel` always carries `noopener`
  with `target`.
- `mapText(source, fn)` from `@tupik/pages/content`: apply a function to the text of an inline source, outside
  links, HTML tags, code spans and placeholders. Made for `transformInline`.

**Collections**

- `slug: 'path'` (with `base`) or a function, so `docs/guide/intro.md` and `docs/api/intro.md` no longer collide.
  The default stays `'basename'`.
- `files` is typed `Record<string, unknown>`, as `import.meta.glob` returns it, and a value that is not a string
  throws with the file and the type received.

**Head, sitemap and feed**

- `PageHead`: `media` on `meta` tags, `bodyAttrs` (validated like `htmlAttrs`) and `jsonLd`, written as
  `<script type="application/ld+json">` with `<` escaped. `DocumentParts` gains `bodyAttrs`; a custom `document`
  writes it as `<body${parts.bodyAttrs}>`. A later head now replaces a `meta` tag only when the name and the `media`
  both match.
- `sitemap`: `lastmod(path)` and `exclude(path)`.
- New entry `@tupik/pages/feed` with `rssFeed` (RSS 2.0) and `RSS_CONTENT_TYPE`.

**Vite plugin**

- `tupikPages({ reactCompat: true })` resolves `react`, `react-dom` and the React JSX runtimes to `preact/compat`.
  Off by default. Server Components, streaming and Suspense for data do not work.

**create-tupik**

- The generated `AGENTS.md` has a short migration playbook that links the migration guide, and the README lists
  the `dashboard` theme.
