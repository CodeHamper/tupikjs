---
title: Islands
description: Interactive pieces that hydrate on their own, and how this site uses search and feedback as islands.
section: Guides
order: 3
updated: 2026-12-09
internalNotes: "INTERNAL_NOTE_NOT_PUBLIC: decide whether the feedback answers should be sent to the team or stay local."
---

Most of a Tupik page is HTML. An island is the one part that needs state in the browser, such as a dialog or a button
that remembers its answer. Only the pages that render an island load its JavaScript.

## Declare and use an island

An island is a component wrapped in `island`, with a name. The file lives in `src/islands` and `src/client.ts` hydrates
every file in that folder.

```tsx file=src/islands/Counter.tsx
import { useState } from 'preact/hooks';
import { island } from '@tupik/pages';

function Counter({ start }: { readonly start: number }) {
  const [count, setCount] = useState(start);
  return <button type="button" onClick={() => setCount(count + 1)}>{count}</button>;
}

export default island('Counter', Counter);
```

Pass the props as plain JSON. Functions, class instances and `children` cannot cross the server boundary. A secret field
is removed from the props before they reach the island.

## Hydration strategies

The third argument of `island` chooses when the island starts.

| Strategy | Hydrates |
| --- | --- |
| `load` | As soon as the page has loaded. This is the default. |
| `idle` | When the browser is idle. |
| `visible` | When the island scrolls into view. |
| `media` | When a media query matches, given as `media`. |

## Search and feedback on this site

The search box is an island named `Search`. It opens with Ctrl K, fetches `/search.json` the first time, and filters the
titles and headings. The feedback question is an island named `Helpful`. It remembers the answer for each page in the
browser, and a "no" links to the editor.

The theme switch is not an island. A small inline script in the head applies the saved theme before the first paint and
handles the clicks, so the page does not wait for a bundle. The copy buttons are not islands either: one listener in
`src/copy-code.ts` serves every code block.

> [!TIP]
> Keep islands small. A component that only shows text belongs in the page, not in an island.

For deployment options, read [Deploying](/docs/deploying).
