---
title: Writing posts without a CMS
description: Markdown files in the repository, a typed schema for the frontmatter and a feed that builds itself.
date: 2026-04-22
tags: [writing, tutorial, feeds]
author: bruno
cover: /covers/writing-without-a-cms.svg
coverAlt: A stack of three sheets with the top one showing a short list of lines.
draft: false
editorNotes: "DEMO_NOTE_NOT_PUBLIC: the table of contents example needs a check on the mobile layout."
---

A content management system is a fine tool for a team that publishes every day from many places. For a blog written by two people, it is often a second product to run. This post describes the setup we chose instead: posts as Markdown files in the repository, a schema for the frontmatter, and a feed that is generated at build time.

## The file

Each post is one file with a short block of YAML at the top, called frontmatter. The body is ordinary Markdown.

```md
---
title: Writing posts without a CMS
date: 2026-04-22
tags: [writing, tutorial]
author: bruno
---

The first paragraph of the body.
```

The fields are the ones the blog needs: a title, a summary, a date, tags, an author key, a cover with its alternative text, a draft flag and a private note. Anything else is an error, because a misspelled field is easier to find at build time than in a published page.

## The schema

The schema says what a valid post looks like. It is the same kind of object that a page uses for its props, so the same rules apply: undeclared fields are removed and secret fields never leave.

1. Declare the fields with their types.
2. Mark the private note as secret, so it is validated but never published.
3. Keep `unknownFields` on `error`, so a typo fails the build.
4. Let the collection sort the entries and skip the drafts.

## The renderer

The built-in renderer covers what a blog needs: paragraphs, headings with stable ids, lists, links, emphasis, code, quotes, images and tables. Raw HTML in the Markdown is escaped, so a pasted script tag shows as text.

| Syntax | Result |
| --- | --- |
| `## Heading` | An h2 with an id and a table of contents entry |
| `- item` | A bulleted list |
| `` `code` `` | Inline code |
| `[text](/about)` | A link on the same site |

Every fenced block becomes a code block with its language in the header. That is the only special handling the page needs.

## The table of contents

Each entry already carries its headings. The post page keeps the level two and level three headings and shows them as a side menu. The menu links to the ids the renderer wrote, so no script is needed to jump to a section.

Keep the headings specific. A heading called "Details" tells the reader nothing in a menu, while "The renderer" does.

## Feeds from the same files

The RSS feed and the llms.txt file read the same list of posts, so they cannot drift apart. Both are generated when the site builds, and both leave out the drafts.

```ts
export function llmsTxt(list: readonly PostSummary[], site: FeedSite): string {
  const lines = list.map((post) => `- [${post.title}](${site.origin}/posts/${post.slug})`);
  return `# ${site.name}\n\n${lines.join('\n')}\n`;
}
```

## Drafts

A post with `draft: true` is validated like the others, which catches broken frontmatter early, but it is not listed, not prerendered and not in the feed. When it is ready, the flag goes back to `false` and the next build publishes it.

## What we would change

The renderer is small on purpose. If a post ever needs a footnote, a math block or an image with a caption, the page can take a custom renderer for that collection. Until then, the built-in one keeps the output safe and the markup predictable.

For a team that outgrows files, a database can replace the collection without changing the pages. The page only asks for entries, so the source is easy to swap.
