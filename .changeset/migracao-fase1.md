---
"@tupik/pages": minor
"create-tupik": patch
---

Second batch for sites moving to Tupik: data and MDX in collections, an asynchronous render, images,
routes per locale and a faster build and dev loop.

**Collections**

- `defineCollectionAsync`: the options of `defineCollection` with a `render` that may return a promise (Shiki, a
  unified pipeline), in a promise of the same collection. Await it once where it is declared. A schema that
  validates asynchronously is accepted there. `defineCollection` did not change.
- `defineData`: a collection of JSON or YAML files, one entry per file, `{ slug, data }`, validated by any Standard
  Schema or left as loaded. A value that is not an object, an array or their JSON/YAML text throws with the file.
- `checkReferences`: checks that a field (a key or a dotted path, a slug or a list of slugs) names an entry of
  another collection, and lists every broken reference with its collection, entry and field.
- MDX without a compiler in the package: `files` also takes a component module, `{ default: Component, frontmatter }`,
  as `@mdx-js/rollup` emits. The `frontmatter` export goes through the schema and the entry has `Content`. Such an
  entry has empty `html` and `body` and no `toc`. `.mdx` is dropped from the slug, like `.md`.
- `cacheKey`: lets a collection with a custom `render` or a Markdown callback take part in the dev render memo.

**Markdown**

- `image` option: `width`, `height`, `srcset`, `sizes`, `class` and `loading: 'eager'` on Markdown images, from a
  callback that gets `{ src, alt, title? }`. The list is closed and every value is checked and escaped; a `srcset`
  with a URL that `src` would refuse is dropped. Without the option the output is the same as before.

**Islands**

- `hydrate: 'only'`: the server writes the wrapper and the props and never runs the component; the client mounts
  it. The equivalent of `client:only`.

**Images**

- New entry `@tupik/pages/images` (build only): `imageManifest` reads the intrinsic size of the images in a folder
  and, with `widths`, writes narrower copies and their `srcset`; `tupikImages()` is the Vite plugin that serves the
  result as `virtual:tupik-pages/images`. It uses `sharp`, a new **optional** peer dependency: nothing else needs
  it, and without it this entry throws with the install command.

**Routes per locale**

- `createPages({ i18n: { locales, defaultLocale, prefixDefault?, origin? } })` serves every page once per locale
  (`/about`, `/pt/about`). The locale is `ctx.params.locale`, the `locale` prop of the page component and
  `page.locale` in layouts, and it is the document language. A page without parameters links its other locales
  with `hreflang` (and `x-default`). `localePath(path, locale, i18n)` builds the address of a path in a locale.
  Without `i18n` nothing changes.

**Build and dev**

- The prerender writes each file as soon as it is rendered, so the build no longer holds the whole site in memory,
  and two paths with the same output file stop it before anything is rendered.
  `tupikPages({ prerenderConcurrency })` renders several pages at once (default 1). `renderStatic` takes
  `{ concurrency }`, and the new `renderStaticEach` hands each file to a `write` callback.
- Dev render memo: the dev server keeps the HTML of every content file whose content did not change, so editing one
  Markdown file no longer renders the whole collection. Keyed by the content of each file and the settings of its
  collection; dropped when a file that is not Markdown changes. `tupikPages({ renderMemo: false })` turns it off. A
  build never uses it.

**create-tupik**

- `--from astro`: writes the Pages starter (the `blog` theme unless `--theme` says otherwise) and `MIGRATION.md`, a
  playbook that maps the source project's collections, pages, islands and images to Tupik Pages with
  `TODO(migration)` items. It does not read the source project and converts no file.
- The `docs` theme has one MDX page, compiled by `@mdx-js/rollup` (a dev dependency of the generated site).
