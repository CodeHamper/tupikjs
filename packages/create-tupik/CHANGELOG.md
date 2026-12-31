# create-tupik

## 1.25.5

### Patch Changes

- ee5bbbb: Republish the web/mobile starter with the current framework ranges: `@tupik/pages ^0.20.2`, the `@tupik/ui` packages at `^0.14.1`, `@tupik/mobile ^0.2.2` and `@tupik/ui-native ^0.2.4`.

## 1.25.4

No changes in this release.

## 1.25.3

No changes in this release.

## 1.25.2

No changes in this release.

## 1.25.1

No changes in this release.

## 1.25.0

No changes in this release.

## 1.24.12

No changes in this release.

## 1.24.11

No changes in this release.

## 1.24.10

No changes in this release.

## 1.24.9

No changes in this release.

## 1.24.8

### Patch Changes

- deef713: Republish the web starter with the current framework ranges: `@tupik/pages ^0.19.0` and the `@tupik/ui` packages at `^0.13.0`.

## 1.24.7

No changes in this release.

## 1.24.6

No changes in this release.

## 1.24.5

### Patch Changes

- df99c2d: Refresh the starter templates' dependency ranges for the current UI release.

## 1.24.4

### Patch Changes

- 89c5968: Publish the current starter dependency ranges: the Pages starter already resolves `@tupik/pages` at `^0.18.0` and `@tupik/ui` (with its UI packages) at `^0.10.0`, but the published `create-tupik` package still shipped older ranges. A patch release brings the npm package in line with the source so new projects receive the current router and testing helpers.

## 1.24.3

### Patch Changes

- 2b41377: Corrections to the `MIGRATION.md` of `--from hugo` and `--from jekyll`.
  
  - The redirects of an address whose last segment has a dot, such as `/posts/v1.2/`, also list the form without the final `/`. That
    form answered 404.
  - Hugo: a taxonomy term with a dot (`node.js`, at `/tags/node.js/`) follows the same rule and moves to `/tags/node-js/`.

## 1.24.2

### Patch Changes

- 2f3c575: Corrections to the `MIGRATION.md` of `--from hugo` and `--from jekyll`.
  
  - Hugo: only the dots of the last segment of an address become `-`. `release-1.2.md` and `release-1.2/index.md` are `release-1-2`, and
    `v1.2/install.md` keeps `v1.2/install`. The command that lists the names to check also lists folders.
    The page of a section in a folder with a dot (`v1.2/_index.md`) is written as `v1-2`, with a redirect from its old address.
  - Jekyll: the redirect of `/page2/` goes to `/page/2/` with `trailingSlash: 'always'`. The example without the final `/` redirected twice.

## 1.24.1

### Patch Changes

- da075c4: Corrections to the `MIGRATION.md` of `--from hugo` and `--from jekyll`, and a check in the CLI.
  
  - File names with a dot (`release-1.2.md`): the slug has to lose the dot, with a redirect from the old address. With
    `trailingSlash: 'always'` the build failed on them.
  - Hugo: translations stay out of the default collection and lose the language in their slug, `.html` addresses are not in
    `sitemap.xml`, and `hugo list all` also lists future and expired pages.
  - Jekyll: posts with several categories need a `[...path].tsx` route, and `/page2/` can stay as it is with `page[num].tsx`.
  - A second `--from` is refused. The last one used to win without a word.

## 1.24.0

### Minor Changes

- 9d3e056: `--from` takes three more sources: `hugo`, `jekyll` and `next`, next to `astro`.
  
  - Each one writes the Pages starter and its own `MIGRATION.md`: mapping tables and a `TODO(migration)` checkbox for each
    piece of work, from content and routes to redirects, SEO, the feed and the final checks.
  - As with `astro`, the CLI does not read the old project and converts no file. The scaffold of `--from astro` is unchanged.

### Patch Changes

- 70b7721: The comment in `src/theme.ts` of the Pages starters says that the head script and `@tupik/ui/js` both ignore an unknown saved theme.

## 1.23.1

### Patch Changes

- 04a5238: The four Pages starters handle the color theme the same way. They save the choice under `tupik-theme`, the key `@tupik/ui` uses, accept
  `light`, `dark` and `auto`, and follow the system when nothing is saved. The dashboard used its own `theme` key and always started light.
  The code is in `src/theme.ts` of the new project, with its tests in `test/theme.test.ts`.

## 1.23.0

No changes in this release.

## 1.22.3

No changes in this release.

## 1.22.2

### Patch Changes

- 2746220: The README of `--template mobile` explains what happens when the answer of a session refresh is lost, and what to weigh before accepting
  the replaced token for longer.

## 1.22.1

### Patch Changes

- 2a4dfc5: The release checklist of `--template mobile` says how to publish over-the-air updates from the workflow of the project, with
  `@tupik/mobile-updates` and the transport of `@tupik/mobile`.

## 1.22.0

### Minor Changes

- d04dc26: `--template mobile` creates an Expo app with an example Tupik API: typed calls, a session in secure storage, live events that
  reconnect and links that open a screen. It comes with a GitHub Actions workflow that builds signed apps in the repository of
  the project, with its own secrets, and a release checklist. The project uses npm, whatever package manager started the CLI.

## 1.21.0

No changes in this release.

## 1.20.0

No changes in this release.

## 1.19.0

No changes in this release.

## 1.18.1

No changes in this release.

## 1.18.0

No changes in this release.

## 1.17.0

No changes in this release.

## 1.16.0

No changes in this release.

## 1.15.0

### Patch Changes

- d1e30cf: `create-tupik --force` does not write through a symbolic link inside the folder you chose: it stops with an error that names
  the link. Every file is checked before the first one is written, so a refused folder is left as it was. The chosen folder
  itself may be a link.

## 1.14.0

### Minor Changes

- 9558b88: The `contract` and `check` scripts of new projects run `tupik contract check` with `--fail-on-weakening`, so a looser
  access rule or a removed data class fails them. The generated `AGENTS.md` and skill say not to weaken a rule to make a
  check pass, how to confirm that a check can fail, and which responses are not shaped. Existing projects are not
  changed: add the flag to their `contract` script.

## 1.13.0

### Patch Changes

- 4034d5e: A literal `--` is ignored instead of failing with `Unknown option: --`. pnpm and bun pass it on to the CLI, so
  `pnpm create tupik@latest my-site -- --template pages` now works like the npm form.
- ac324a1: READMEs checked against the code. The usage examples of `@tupik/core`, `@tupik/middleware`, `@tupik/node`, `@tupik/uws`
  and `@tupik/testing` compile in strict mode. New in the text: every `createApp` option, the timeouts and retries of
  `@tupik/client`, `create-tupik --example`, and how npm, pnpm and bun pass flags to `create-tupik`. The rule links that
  `tupik-lint` writes in SARIF (`helpUri`) now reach the section of the rule. No code changed.

## 1.12.1

No changes in this release.

## 1.12.0

### Minor Changes

- ad5088f: `create-tupik --template pages`: the themes use the application components of Tupik UI 0.6 and lose the parts that only looked real.
  
  - **Dashboard**: a command palette (Ctrl K) with pages, actions and customers in place of a search box that did not filter; a due date filter in the address, as a form on wide screens and a bottom sheet on phones; a new invoice page with a typed action, a customer combobox and a date field; a Refresh that reads a typed `/api/invoices` route, with a loading state and an error state; and an inbox with resizable panes that sends on Enter. The phone menu opens from the start side. The sample invoices, customers and totals now agree with each other.
  - **Landing**: the sign-in is a real form. Before, its button opened the account without a session and got a JSON 401. The account has a sign-out and, on phones, a menu. The customer quotes are a carousel.
  - **Docs**: the search is a command palette with loading, error and retry states, ignores accents and keeps the active result in view. Code blocks have a copy button.
  - **All themes**: a favicon, and tables and code that scroll sideways can be reached with the keyboard.

## 1.11.0

### Patch Changes

- ffc0d09: `create-tupik --from astro` writes a `MIGRATION.md` section for middleware and environment variables. It maps
  `src/middleware.ts` to `module.use(...)` with `@tupik/middleware`, and `import.meta.env` settings to `defineEnv` and
  `publicEnv` from `@tupik/env`, each with a `TODO(migration)` item. The site migration guide gets the matching Astro row.
- ffc0d09: The next steps printed after a scaffold name the package manager that started the CLI: `pnpm create tupik` prints
  `pnpm install` and `pnpm run dev`, `yarn` and `bun` likewise. The default is npm, also when the caller is unknown. The bun
  template keeps its bun commands. The generated files still show npm commands.

## 1.10.0

No changes in this release.

## 1.9.0

No changes in this release.

## 1.8.0

### Patch Changes

- 7c592a0: `create-tupik --template pages`: the four themes have a new look. Each one ships its own stylesheets in
  `src/design/*.css`, built only on the Tupik UI tokens (light and dark, any `data-brand`) and kept in the components
  layer, so the utility classes still win. Landing: hero stage with a framed product preview, customer rail, numbered
  bento, steps on a rail, featured plan and a FAQ panel. Blog: serif headlines, a masthead over a double rule, a framed
  lead story and numbered post cards. Docs: hero on a grid, quick start on a rail, section cards with a page index, ruled
  sidebar and table of contents, and wide tables that scroll inside their frame. Dashboard: tinted sidebar with a marked
  current page, ruled page header, indicators in one panel and a framed sign-in. Routes, copy, data and forms are the same.

## 1.7.0

No changes in this release.

## 1.6.0

### Patch Changes

- 183f402: The API examples (`--example minimal`, `webhooks`, `realtime` and `mcp-server`) declare their schemas with
  `@tupik/schema/builders`. A generated app depends on `@tupik/schema`; `minimal`, `webhooks` and `mcp-server` no longer
  depend on `zod`.
  
  - `realtime` keeps `zod` for the message text and the body that holds it: `trim()` changes the value, and the
    builders never transform.
  - `mcp-server` marks the fields themselves: `s.string().pii()` for the e-mail and `classify(s.string(), 'health')`
    for the diagnosis. The audit and the MCP tools see the same classes as before.
  - One input is now refused: an empty `Last-Event-ID` header on `GET /events` of `realtime` answers 400 (it used to
    count as `0`).
  
  The READMEs of `@tupik/core`, `@tupik/schema`, `@tupik/openapi` and `@tupik/testing` show their schema examples with
  the builders. Any Standard Schema v1 (Zod, Valibot and others) still works everywhere.

## 1.5.7

### Patch Changes

- ee78cf5: Migration quick wins for sites coming from existing frameworks.
  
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
- ee78cf5: Second batch for sites moving to Tupik: data and MDX in collections, an asynchronous render, images,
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

## 1.5.6

### Patch Changes

- 60c22c6: `tupik routes` lists every route with its access rule, auth level, sensitive data and tags, and `tupik request` calls the app in process (no server, no port) and prints `{ status, headers, body }` as JSON. New projects get `npm run routes` and `npm run request`, and their AGENTS.md tells agents to use them. A module written `src/app.ts` (as the generated scripts do) now loads as a file instead of failing as a package name.
- 639f54a: The Pages starters now live as real files under `packages/create-tupik/starters/pages`; the generated output is unchanged.

## 1.5.5

No changes in this release.

## 1.5.4

No changes in this release.

## 1.5.3

### Patch Changes

- 510050f: The workers template installs `@cloudflare/workers-types@^5.0.0`, the major that `wrangler@4` expects, so `npm install` resolves in a fresh project.
  
  The pages starter wraps its narrow sections in `container container-narrow`: `container-narrow` only sets the width, so the blog list, the docs index and the landing closing section were touching the left edge.

## 1.5.2

### Patch Changes

- 2287846: The pages starter installs `@tupik/pages@^0.2.0` and `@tupik/ui@^0.1.1`, so new projects get layout heads, affixed route params and the tokens export.

## 1.5.1

### Patch Changes

- 7a080d5: The Pages starter no longer prints the preview notice: `@tupik/pages` and the Tupik UI packages are on npm, so `npm install` works right after scaffolding.

## 1.5.0

### Minor Changes

- 26eb247: `create-tupik --example <minimal|webhooks|realtime|mcp-server>` scaffolds a complete example app (Task 9). The flag is orthogonal to `--template`, implies the Node.js runtime (the only runtime of this round), and the generated project carries its tests (`@tupik/testing`), a manager-agnostic `check` script that includes the `tupik contract check` against the shipped `contract/baseline.json`, and published `@tupik/*` ranges (never `workspace:^`). The runtime templates (`node`/`bun`/`workers`) likewise gain `contract/baseline.json`, a `contract` script and a `check` script.
- 26eb247: `create-tupik --template pages --theme <landing|blog|docs>` scaffolds a Tupik Pages site (Preact SSR and islands) styled with Tupik UI: a landing page with pricing, a blog with posts or a docs site with a sidebar. Each theme has one data page whose loader returns a `secret` field the props schema cuts, and one island. `--theme` alone implies `--template pages`. `@tupik/pages`, `@tupik/ui` and `@tupik/ui-blocks` are still previews, so the generated project prints a notice until they are on npm.

### Patch Changes

- 26eb247: Second review of the auxiliary packages.
  
  - `@tupik/lint`: `tupik/no-unscoped-lookup` counts a manual ownership check only when it is the test of an `if` whose branch returns or throws. A comparison whose result is discarded, one against a literal, or one whose branch does not leave the handler no longer silences the rule. `tupik/no-dynamic-key-write` follows request data by binding and function scope, and also tracks `Object.entries`/`Object.keys` callbacks, destructured handler parameters, `await ctx.req.json()`, and `Reflect.set`. Only `Object.create(null)` is exempt, and a key checked first (`ALLOWED.has(k)`, `Object.hasOwn`, a `__proto__` rejection that returns) is not reported.
  - `@tupik/env`: `boolean()` looks its words up in a `Map`, so `constructor` and `__proto__` are invalid values. `url({ protocols })` accepts names without the colon (`'https'`). Variables are read as own properties of the source, and a variable named `__proto__` is kept as an own value.
  - `@tupik/password`: concurrent `initPassword` calls load the wasm one after another, so a failing load no longer drops the module a concurrent good load is still loading.
  - `@tupik/mcp`: a `:param` value of `.` or `..` is refused like a wildcard dot segment, because the URL parser would normalize it out of the route.
  - `@tupik/infra`: a `toJSON` that returns a new object with another `toJSON` counts one level of depth per hop, so the redactor ends at `[truncated]` instead of overflowing the stack.
  - `@tupik/testing`: the fuzzer varies `*wildcard` captures too. `fillPath` encodes each part of a wildcard value. `expectContract` fills `:id` and `*rest` placeholders when the path has a query string.
  - `create-tupik`: the derived package name is capped at npm's 214 characters, and the Bun template pins `@types/bun` to `^1.4.5` instead of `latest`.

## 1.4.1

No changes in this release.

## 1.4.0

## 1.3.0

## 1.2.1

### Patch Changes

- 96f718f: New projects link to the documentation at https://tupik.org (README and `AGENTS.md`).

## 1.2.0

## 1.1.0

## 1.0.0

### Major Changes

- First stable release, published on npm together with every `@tupik/*` package and `create-tupik`. The changes since 0.2.1 are summarized in the [root changelog](https://github.com/CodeHamper/tupikjs/blob/main/CHANGELOG.md#100-2026-12-02).

## 0.2.1

## 0.2.0

### Minor Changes

- b947109: `@tupik/infra` is now a real, public package: `createMemoryStorage` + `namespaced` (pluggable key/value storage with TTL), `createLogger` (structured JSON logger with level filtering, child bindings and redaction) and `createRuntimeTracer` (duck-typed OpenTelemetry spans, no SDK dependency). Zero dependencies, no `node:*` imports. `create-tupik` is no longer private, so `pnpm create tupik` can be installed once published.

### Patch Changes

- 29c40e1: Every package now ships a README, its own MIT `LICENSE` file and npm metadata (`description`, `keywords`, `homepage`, `repository` with `directory`, `bugs`). `create-tupik` no longer declares an `exports` entry: it is a CLI-only package (`bin`), and importing it used to execute the CLI.
