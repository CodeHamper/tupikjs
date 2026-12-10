---
title: createPages
description: Options of createPages, the function that turns the pages folder into a module, with the static build and the headers.
section: Reference
order: 3
updated: 2026-12-09
internalNotes: "INTERNAL_NOTE_NOT_PUBLIC: keep the trailingSlash row in step with the Workers section of the deploy guide."
---

`createPages` builds the page module from the `src/pages` glob. Register it on the app with `app.register(pages)` and
add `.notFound(pages.notFound)` so `_404` answers unknown URLs.

## Options

| Option | Type | Purpose |
| --- | --- | --- |
| `pages` | the `import.meta.glob` result | The page modules, keyed by path. |
| `assets` | `PageAssets` | Scripts and styles of the client build. |
| `title` | text | Default document title. |
| `lang` | text | The `lang` of `<html>`. |
| `head` | a head object | Applied to every page. Only this head may hold inline scripts. |
| `htmlAttrs` | attributes | Attributes of `<html>`. |
| `headers` | object of header names and values | Added to every response, and written to `_headers` by the static build. |
| `staticPaths` | `() => paths[]` | Extra files for the static build, such as `llms.txt` or a `.md` copy. |
| `sitemap` | `{ origin }` | Writes `sitemap.xml` for the prerendered pages. |
| `redirects` | object | Each pair answers with a 308. |
| `trailingSlash` | `'never'` or `'always'` | `'never'` is the default. |
| `htmlFiles` | `'directory'` or `'file'` | How prerendered pages are written to disk. |
| `viewTransitions` | boolean | Smooth page changes between full page loads. |
| `prefetch` | `'hover'` or `'eager'` | Prefetches same-origin links. |

## Static build

With `prerender` on, which is the default for Node, the build writes every prerendered page, every `staticPaths` file,
`_redirects`, `_headers`, `sitemap.xml` and `404.html` to `dist/client`. A path with an extension is written as the bytes
the app returns for it. A path without one must answer HTML.

## Headers and content security

`headers` are added to the app's responses and to `_headers`. A Content-Security-Policy in this list must allow any inline
script you set in the head, which is why this starter leaves the policy out.

> [!TIP]
> Set `origin` for the sitemap to the public address of the site, without a trailing slash.
