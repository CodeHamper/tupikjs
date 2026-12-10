---
title: Pages that ship almost no JavaScript
description: Render on the server, then hydrate only the parts that need a script.
date: 2026-02-03
tags: [performance, tutorial]
author: bruno
cover: /covers/fast-pages.svg
coverAlt: A thin horizontal bar split into a large calm section and one small highlighted segment.
draft: false
editorNotes: "DEMO_NOTE_NOT_PUBLIC: add the benchmark chart once the second run is done."
---

Most of a blog is text. Text does not need a framework running in the browser, and every kilobyte of script we send is a kilobyte the reader waits for before the page feels ready. This post explains how we keep the script budget close to zero without giving up the interactive bits.

## The budget

We set a limit per page before we write a line of markup. The number is arbitrary, but a visible limit makes every new dependency a decision instead of a habit.

| Page | Script budget | Islands |
| --- | :---: | ---: |
| Home | 0 KB | 0 |
| Post | 4 KB | 2 |
| Tag | 0 KB | 0 |

The islands column matters most. A post page hydrates two small components: a copy button and a reading bar. Everything else is HTML that the server already rendered.

## Render first

The server returns complete HTML. The browser can paint the article before any script runs, and a search engine reads the same text a reader sees. That order is the reason the page feels fast on a slow phone, even before the script finishes.

```ts
import { definePage } from '@tupik/pages';

export default definePage({
  access: 'public',
  prerender: true,
  component: () => <p>Shown before any JavaScript runs.</p>,
});
```

A page without an island has no client entry at all. The build decides that for you, so adding text never adds script.

## Hydrate only what moves

An island is a component that needs state in the browser: a button that copies a link, a counter, a form that validates as you type. Each island declares its own props, which must be plain JSON, and it hydrates when its page loads.

1. Keep the server output complete, so the page reads without script.
2. Mark the interactive part as an island with a name.
3. Pass only public data as props, never a secret.
4. Measure the island's size after every change.

## What we measured

On a mid-range phone over a throttled connection, the article was readable within the first paint. The reading bar appeared after the script arrived, about a fifth of a second later. Nobody has complained about the delay, because nothing on the page waits for it.

> The fastest script is the one the page never needs.

## Keep it that way

Review the budget table when a post adds a widget. If the number of islands grows, ask whether a link or a form would do the same job without a script. Often it would.
