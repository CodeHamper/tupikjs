---
title: definePage
description: Every option of definePage, with the type each one takes and what it does.
section: Reference
order: 1
updated: 2026-12-09
internalNotes: "INTERNAL_NOTE_NOT_PUBLIC: verify the option list against the published types before each minor release."
---

`definePage` declares one page. It is the default export of a file under `src/pages`.

## Options

| Option | Type | Required | Notes |
| --- | --- | --- | --- |
| `access` | `'public'`, `'authenticated'` or an access rule | Yes | Checked before `load` runs. |
| `props` | a Standard Schema v1 schema | When `load` is set | The loader output is cut to this schema. |
| `load` | `(ctx) => data or Response` | No | A `Response` replaces the page: redirects and 404s. |
| `component` | `(props) => VNode` | Yes | A Preact component. |
| `title` | text or `(props) => text` | No | The document title. The default comes from `createPages`. |
| `head` | a head object or `(props) => head` | No | Description, canonical link, meta tags and `<html>` attributes. |
| `prerender` | `true` or `() => parameters[]` | No | Writes the page at build time. Public pages only. |
| `action` | `{ input, handle, access? }` | No | One form per page. A POST to the page URL. |

## Cutting the props

A field the schema does not list is dropped. A field marked `secret` with `classify` is removed, and in development the
build throws instead of cutting it silently. Mark a field `pii` when it is personal data that should be audited, not hidden.

## Prerendering with parameters

A dynamic page lists the values to write. The function returns one object per page, keyed by the route parameter.

```ts file=src/pages/docs/[...path].tsx
export default definePage({
  access: 'public',
  props: DocProps,
  prerender: () => orderedDocs().map((entry) => ({ path: entry.slug })),
  load: (ctx) => { /* ... */ },
  component: (page) => <Article {...page} />,
});
```

A page whose loader returns a `Response` never renders its component, so the component can be a placeholder there.
