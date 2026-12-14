---
title: Writing pages
description: Declare a route with a file, choose its access, load data with props, and keep secret fields out of the HTML.
section: Guides
order: 1
updated: 2026-12-09
internalNotes: "INTERNAL_NOTE_NOT_PUBLIC: add an example of a page with a form action once it is in the starter."
---

A page is a file under `src/pages` that default-exports `definePage`. A page without data is static. A page with data
declares `props`, which is the schema the loader output is cut to, and a `load` function.

## A static page

```tsx file=src/pages/about.tsx
import { definePage } from '@tupik/pages';
import { Layout } from '../components/Layout.js';

export default definePage({
  access: 'public',
  prerender: true,
  component: () => (
    <Layout>
      <h1 class="display">About</h1>
    </Layout>
  ),
});
```

`prerender: true` writes the page to a file at build time, so it is served without running any code.

## A page with data

The loader returns the data, and the schema decides what reaches the HTML. Fields you do not list are dropped. A field
marked `secret` is removed even if the loader returns it.

```tsx file=src/pages/accounts/[id].tsx
import { classify } from '@tupik/core';
import { definePage, notFound } from '@tupik/pages';
import * as s from '@tupik/schema/builders';

const AccountProps = classify(
  s.object({ id: s.string(), name: s.string(), apiKey: s.string() }),
  { apiKey: 'secret' },
);

export default definePage({
  access: 'authenticated',
  props: AccountProps,
  load: async (ctx) => {
    const account = await findAccount(ctx.params['id'] ?? '');
    if (account === undefined) return notFound();
    return account;
  },
  component: (account) => <h1>{account.name}</h1>,
});
```

> [!WARNING]
> Every page declares `access`. A page without it does not compile, so a new page cannot be public by accident.

## Titles and head tags

Give each page a `title`, and a `head` with a `description` and a `canonical` link. Both can be functions of the props, as
the article page does for its own title and summary.

| Option | Purpose |
| --- | --- |
| `access` | Who may open the page: `'public'`, `'authenticated'` or a rule of your own. |
| `props` | The schema the loader output is cut to. Required when `load` is set. |
| `load` | Returns the data, or a `Response` such as a redirect or a 404. |
| `prerender` | `true` for a fixed page, or a function that lists the parameters to write. |
| `head` | Description, canonical link, Open Graph tags and attributes of `<html>`. |

Continue with [Markdown content](/docs/markdown-content) to see how this site turns Markdown files into pages.
