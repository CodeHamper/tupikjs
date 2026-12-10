---
title: Markdown content
description: How each Markdown file becomes a page, what its frontmatter must contain, and the syntax this site renders.
section: Guides
order: 2
updated: 2026-12-09
internalNotes: "INTERNAL_NOTE_NOT_PUBLIC: confirm the callout names with the design team before the next release."
---

Every file in `src/content/docs` is one page. The file name, without `.md`, is the slug, so `markdown-content.md` is
served at `/docs/markdown-content`. Slugs must be unique across the folder.

## Frontmatter

The frontmatter is YAML at the top of the file. The collection checks it against a schema when the build starts, and a
file that does not match fails with its name in the error.

| Field | Type | Use |
| --- | --- | --- |
| `title` | text | The heading and the sidebar label. |
| `description` | text | The summary under the heading, and the meta description. |
| `section` | one of the three sections | Where the page is listed. |
| `order` | whole number | Position inside its section. |
| `updated` | date as `2026-12-09` | The "Last updated" line. |
| `internalNotes` | text | Secret. Never rendered, never in a feed. |

The collection is strict: a field that the schema does not declare stops the build. Add the field to the schema first.

## Code blocks with a file label

Put `file=` and a path after the language on the opening fence line. The label is shown above the block. A fence
without a label renders as a plain block.

```ts file=src/app.ts
export const app = createApp();
```

```bash
npm run build
```

## Callouts

A quote whose first word is one of the callout markers becomes an alert: `[!NOTE]` for context, `[!TIP]` for advice and
`[!WARNING]` for something that can break the site.

> [!NOTE]
> The title of a callout comes from its marker. The text after the marker is the body.

## Tables

Tables scroll sideways on a phone instead of stretching the page.

| Element | How it renders |
| --- | --- |
| Paragraph | Body text, with `inline code` and *emphasis*. |
| Level 2 and 3 headings | Sections with anchors, listed in "On this page". |
| Fenced code | A dark block, with a file label when one is given. |
| Table | A table that scrolls sideways on a phone. |
| Callout | An alert, from a quote that starts with a marker. |

## Headings and anchors

Each level 2 and 3 heading gets an anchor. The search index links to the anchor, and "On this page" lists the same
headings. Keep the headings short, because they are also the search results.

Next, read [Islands](/docs/islands) to see how the search box and the feedback question are built.
