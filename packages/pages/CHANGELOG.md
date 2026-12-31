# @tupik/pages

## 0.20.2

### Patch Changes

- 4c4b045: Replace two regular expressions flagged by static analysis with linear scans. `highlight` now finds the `(` that marks a function call by skipping whitespace with a character loop (the same characters `\s` matches) instead of a sticky regex. The visible page text that `expectFormErrors` reads now drops comments, `script`, `style` and `template` elements and tags with index scans instead of a lazy regex chain with a backreference, so markup with many unclosed openers is read in linear time. Security hardening; the output is unchanged for every input.
- @tupik/core@1.25.4

## 0.20.1

### Patch Changes

- ccbc298: Trim leading and trailing slashes with linear index scans instead of regular expressions. Inputs with long runs of slashes (a lint directory pattern, an update server URL, the `tupik` CLI working directory, `llms.base`, image `variants`, the `cloudflareImages` origin and source, and the test app `baseUrl`) are now trimmed in linear time. Security hardening flagged by static analysis; no behavior change.
- @tupik/core@1.25.3

## 0.20.0

### Minor Changes

- e803ea1: Export `INLINE_STYLE_CSS` and `INLINE_STYLE_HASHES`: the exact CSS of the two inline `<style>` blocks the default
  document writes (`island`, on every page, and `viewTransition`, when `viewTransitions` is on) and their SHA-256 CSP
  source expressions, to put in `style-src` or `style-src-elem`. When the default document is used, `createPages` now
  checks a `headers` Content-Security-Policy and throws if its `style-src-elem`, `style-src` or `default-src` would block
  those styles, naming the missing hash or hashes. The public API has no breaking change: a site without a CSP, a policy
  that allows the styles and a custom `document` behave as before. A `headers` policy that already blocked them (for
  example a bare `default-src 'self'`, under which islands lost `display: contents`) now fails at startup until the hash
  is added.

## 0.19.0

### Minor Changes

- fc9f6ce: Route metadata for the document head in the client-side router.
  
  - **`meta` on a route.** A route of `@tupik/pages/router` takes `meta: { description, robots, canonical }` (or a function
    of `RouteProps`). The Router applies `<meta name="description">`, `<meta name="robots">` and `<link rel="canonical">` on
    every navigation, including back and forward, creating or updating each element through DOM attributes. A field a route
    leaves out, a route without `meta` and the unmount restore the values from before the Router (or remove elements the
    Router created), so metadata never leaks between routes. An empty string is a value, and `canonical` is kept as written,
    relative or absolute.
  - **Errors and types.** `RouteMeta` is exported from `@tupik/pages/router`. A `meta` function that throws follows the same
    render error path as `title` (`error`, `onError`, the boundary above the Router and `tk:navigation-end` with `error`),
    without applying metadata halfway. `document.title` stays on `title`.
  - **Limits.** Only `description`, `robots` and `canonical`; no Open Graph or Twitter cards, `<html lang>`, JSON-LD or
    dates; no automatic canonical from the URL. `notFound` has no `RouteDefinition` and therefore no `meta`; layouts do not
    define it. The Router has no SSR head, and one Router per page manages the head.

## 0.18.4

### Patch Changes

- 8a1b4aa: Trim leading blank lines and trailing whitespace of `llms` bodies with linear scans instead of a backtracking regular expression.
- @tupik/core@1.24.7

## 0.18.3

### Patch Changes

- 2c38029: Log the request path as a separate argument to `console.error` so a pathname containing printf specifiers (`%d`, `%c`, `%s`, `%o`) is no longer interpreted as a format string and cannot corrupt or drop the error message and stack.
- Updated dependencies [3ce83d2]
  - @tupik/core@1.24.6

## 0.18.2

### Patch Changes

- ae4258f: Harden the Markdown scanners so hostile input stays linear: fenced code, headings, list items, table delimiter rows, HTML tags and trailing-space line breaks are now scanned without polynomial regex backtracking, preserving output for every input (including tabs, CRLF, U+2028 and U+2029).

## 0.18.1

### Patch Changes

- dc659c7: Fix the client-side router navigation lifecycle and focus. An error thrown by a route `title`, the `loading` fallback or a layout now ends its `tk:navigation-end` with `error` before the error leaves the Router, calls `onError` once, shows the error fallback (outside the route layouts when a layout throws) and a ready screen replaces a failed loading fallback. Focus is kept for a lazy navigation whose hash or query changes while loading, and a successful retry of a failed load now focuses the title at mount and on a query-only navigation too, as does a successful `reset` whenever `focusTitle` allows it; the loading fallback never takes focus.
- @tupik/core@1.24.4

## 0.18.0

### Minor Changes

- 4064e08: Lazy routes, navigation events and error boundaries in the client-side router, and source maps in the build.
  
  - **Lazy routes.** A route of `@tupik/pages/router` takes `lazy: () => import('./Reports.js')` instead of `component`. The screen is
    loaded once, on the first visit, while `loading` (of the route or of the Router) is shown inside the layouts. Only the last
    navigation decides what is on screen.
  - **Prefetch.** `Link` loads the screen of a lazy route when the pointer or the focus reaches it (`prefetch={false}` turns it off),
    and `useRouter().prefetch(to)` does it from code.
  - **Errors.** `error`, of a route or of the Router, is shown inside the layouts when a screen throws or fails to load, with `reset` to try
    again. `onError` is the hook for a collector. `ErrorBoundary` does the same for any part of a tree. Without `error` and `onError`, an
    error of a screen goes up as before.
  - **Events.** `tk:navigation-start` and `tk:navigation-end` on `window`, one end for every start, for a progress bar.
  - **Source maps.** `tupikPages({ sourcemap: true | 'hidden' })` writes the maps of the client build; `'hidden'` leaves out the
    `sourceMappingURL` comment. A map contains the source code, so delete it before publishing `dist/client`. Without the option, builds do not change.
  - **Bytes per route.** What islands load later with `import()` is printed as `js on demand` and written as `bytes.jsOnDemand` in
    `tupik-pages.json`. It is not in `js`, and `budgets` works as before.
  
  `RouteDefinition` is now a union type, `component` or `lazy`: an `interface` that extended it has to become a `type` with `&`.

## 0.17.0

### Minor Changes

- 3ad9edd: Persistent nested layouts in the client-side router. A route of `@tupik/pages/router` takes `layouts`, the components around its
  screen from the outermost to the innermost: `{ pattern: '/app/docs', component: Docs, layouts: [AppShell, DocsLayout] }`. The layouts
  two routes have in common, counted from the first, stay mounted when the app moves between them with `navigate`, `<Link>`, back or
  forward, so their state, fields and effects survive; the ones that differ are swapped.
  
  A layout receives the props of the current route plus `children` (`LayoutProps`, `LayoutComponent`) and can use `useRouter()` and
  `<Link>`. `notFound` has no layouts: a wildcard route with `layouts` shows a not found screen inside the shell. Routes without
  `layouts` work as before, and the `_layout.tsx` files, rendered on the server, are separate.

## 0.16.0

### Minor Changes

- 087876e: New subpath `@tupik/pages/router`, a minimal client-side router. `<Router routes={[{ pattern, component, title }]}>` renders every
  screen of an application as one Preact tree, so the context around it is shared, and follows `navigate`, `<Link>` and the back and
  forward buttons without loading a page. `useRouter()` gives the decoded `params` and `query`, `searchParams`, `pathname`, `hash` and
  `navigate(to, { replace, scroll, focus })`. A change of path moves the focus to the title of the screen (`focusTitle={false}` turns it
  off), and the `title` of a route sets `document.title`.
  
  Patterns are those of `href`, ranked as on the server. `matchPath`, `matchRoutes` and `parseRouteUrl` are pure and work in Node. The
  Router itself runs in the browser only, as in an island with `hydrate: 'only'`: it does not render on the server, run loaders, load
  routes on demand or nest layouts.

## 0.15.0

### Minor Changes

- 021f29f: New subpath `@tupik/pages/testing`, to test a Preact component that reads `location` in jsdom. `mountRoute(Component, options)` sets
  the address of a route (`route`, `params`, `query`, `hash`), renders the component and returns `container`, `url`, `rerender` and
  `unmount`; `unmount` removes the container and restores the previous address, and so does a render that throws.
  `setTestRoute(options)` sets only the address and returns `restore`. `routeUrl(options)` is pure and returns the address as text, with
  parameters encoded as in `href`.
  
  It is not a client router: no route is matched and no loader runs. The subpath can be imported in Node without a DOM, and `jsdom` is
  installed by the app.

## 0.14.1

### Patch Changes

- 2b41377: `consentScript` checks the type of every option. A value of the wrong type, such as `integrity: null` or `crossOrigin: true` from
  plain JavaScript, throws a `TypeError` that names the option (`consentScript integrity must be a string`) instead of an internal
  error. `undefined` still means absent. A non-boolean `async` or `defer`, which was ignored, throws too.
  
  The banner in the README reloads the page when a consent script already ran in it, not by the choice stored before. The old
  condition missed a choice changed in another tab and a storage that was cleared. The Content-Security-Policy note names the inline gate.
- @tupik/core@1.24.3

## 0.14.0

### Minor Changes

- d2ce143: Third-party scripts that wait for consent. Nothing changes for a site that does not use the new helpers.
  
  - `consentScript({ src, category, ... })` returns an inert `<script type="text/plain">` tag with every attribute escaped.
  - `consentGate()` returns a small inline script that loads the tags whose category the visitor granted, once and in document
    order: by the choice in `localStorage` (`tupik-consent`) and by the `tk:consent` event. With no choice, an invalid one or a
    blocked storage, nothing loads.
  - `readConsent()` and `writeConsent(choice)` read and store the choice in the format of the gate, for the site's own banner. They are also in
    `@tupik/pages/client`.
  - Revoking does not unload a script that already ran: reload the page for that. A strict Content-Security-Policy needs the
    hash of the gate, or a nonce.

### Patch Changes

- 2f3c575: `robotsFile` and `createPages({ robots })` name the field when a rule holds an object with a BigInt, as in `allow: { a: 7n }`. The error was
  the one of `JSON.stringify`. An object in `userAgent`, `allow` or `disallow` is now refused with its place in the rules, such as
  `rules[0].allow`, and a Symbol is shown in the message instead of `undefined`. The values a rule accepts are the same.
- @tupik/core@1.24.2

## 0.13.2

### Patch Changes

- da075c4: `robotsFile` and `createPages({ robots })` refuse `rules: null` with the `TypeError` of `rules` that is not a list. It was taken for a
  missing value, so the file allowed every crawler. Leave `rules` out for that default. A `userAgent`, `allow` or `disallow` that is not a
  string now throws a `TypeError` too, with the same message, and a BigInt is named in it.
- @tupik/core@1.24.1

## 0.13.1

### Patch Changes

- 70b7721: `robotsFile` and `createPages({ robots })` say what is wrong with `rules` of the wrong type. A list with `null` or a string in it throws a
  `TypeError` that names the item (`rules[0]`), `rules` that is not a list throws one too, and a `userAgent`, `allow` or `disallow` that is
  `null` or a number gets the error of an invalid value. They used to fail with an error of the JavaScript engine. Valid rules give the same file.
- @tupik/core@1.24.0

## 0.13.0

### Minor Changes

- a171234: `robots.txt` and an opt-in SEO audit for the static build. Nothing changes without the new options.
  
  - `createPages({ robots })` writes `robots.txt`: one group per rule (`userAgent`, `allow`, `disallow`) and the `Sitemap` line of
    `robots.origin` or `sitemap.origin`. Invalid tokens, paths and origins throw at startup. `robotsFile(origin, options)`
    returns the same file, and `AI_CRAWLERS` lists known tokens of AI crawlers (`training`, `search`) for the rules that want them.
  - `tupikPages({ seo: true })` audits the prerendered pages and prints the findings: title, description, language, headings, `alt`,
    canonical, Open Graph, JSON-LD, internal links and placeholder text. `seo: { failOn: 'error' | 'warning' }` also fails the
    build, before any page is written; `rules` and `exclude` adjust it. `auditSeo(files, options)` runs it over any `StaticFile` list.
  - `jsonLdGraph(nodes)` builds one schema.org `@graph` for `PageHead.jsonLd` and refuses a missing or repeated `@id`.
  - `checkLinks`, `canonicalPath` and the output path of a page take linear time on any input. The last two give the same results.
  - `checkLinks` now reads the markup as a browser does, so a page with unusual or broken markup may get a different result:
    - the first of a repeated attribute counts: in `<i id="a" id="b">` the id is `a`, and a link to `#b` is broken;
    - tags in the text of `<textarea>` and `<title>`, in CDATA inside a drawing and in `<!...>` or `</ ...>` are not links or ids;
    - a comment, `<script>`, `<style>`, `<textarea>`, `<title>` or quoted value that never ends takes the rest of the page;
    - `<!-->` is a whole comment, so what follows it is read;
    - `<style/>` and `<script/>` in the HTML of a `<foreignObject>` stay open, as anywhere in HTML;
    - a value without quotes may have a quote inside: `href=/a"b` is the link `/a"b`.

### Patch Changes

- @tupik/core@1.23.1

## 0.12.1

### Patch Changes

- a2f97f0: Tests only: the linear-time check of the code highlighter measures CPU time instead of the clock. The package itself does
  not change.
- @tupik/core@1.18.1

## 0.12.0

### Minor Changes

- d1e30cf: `tupikPages({ timings: true })` prints one line after the build with the time of each phase: `client` and `server` (the Vite builds), and `prerender` with its steps `import` (the server entry is loaded and the pages listed), `render` (each page is rendered and written as it is done), `write` (the files that follow the pages: llms and links) and `audit` (the audit manifest, the bytes and the budgets). The line goes through the Vite logger. Off by default: nothing is measured or printed without the option.

### Patch Changes

- d1e30cf: The static build refuses to write a page or a build file through a symbolic link inside its output folder: the write
  stops with an error that names the link, instead of going to the folder the link points to. The form reader also keeps
  the body in one buffer that grows up to the form limit, so a form sent in very small chunks costs about its size in
  memory.
- Updated dependencies [d1e30cf]
- Updated dependencies [d1e30cf]
  - @tupik/core@1.15.0

## 0.11.2

### Patch Changes

- d458df3: Tests only: the ones that keep the Markdown renderer linear on hostile input measure processor time, so a busy machine no longer
  fails them. The limit is the same. No code changed.
- Updated dependencies [9558b88]
  - @tupik/core@1.14.0

## 0.11.1

### Patch Changes

- 4034d5e: `virtual:tupik-pages/assets` and `virtual:tupik-pages/images` are typed as `PageAssets` and `ImageManifest`. The declarations
  used relative imports, which TypeScript refuses there, and with `skipLibCheck` both modules became `any`. The optional fields
  of `rssFeed` (`language`, `description`, `date`, `guid`) accept `undefined`, so the optional fields of a collection can be passed
  as they are under `exactOptionalPropertyTypes`.
- ac324a1: README checked against the code: the `createPages` examples no longer use the variable they declare, `classify` and
  `unknownFields` are described as they work, the API table lists `collectPrerenderPaths`, `checkLinks` and `llmsFiles`, and
  the links work on npm. No code changed.
- Updated dependencies [ac324a1]
  - @tupik/core@1.13.0

## 0.11.0

### Minor Changes

- ffc0d09: `withStatic` (`@tupik/pages/node`) now answers the static files with the security headers of the static build and
  with validators.
  
  - Every file carries the headers of `_headers`, the file the static build writes: the same list as the `headers`
    option of `createPages`. Before, the prerendered HTML served by Node had none of them. The new `headers` option
    replaces that list for `withStatic` (`{}` sends none); it is validated when the server is created.
  - Each file has a strong `ETag` (SHA-256 of its bytes, cached by path, size and modification time). A `GET` or `HEAD`
    whose `If-None-Match` matches it, by a list, a weak tag or `*`, gets `304 Not Modified` with no body, and the 304 keeps
    `ETag`, `Cache-Control`, `Vary` and the security headers.
  
  Responses that the app renders are not changed. The cache rules and the path checks are the same as before.

### Patch Changes

- ffc0d09: `reportErrors` no longer sends the query string or the fragment of any address in an error event. Before, the page
  address was sent whole, so a `?token=` or `#access_token=` in the URL reached the collector. Now the page address
  (`request.url`) and the URLs inside `message` and `extra.stacktrace` lose their query and their fragment. Line and
  column numbers of stack frames are kept.
  
  The new `includeQuery: true` option keeps the query string in those addresses; the fragment is still never sent. Paths
  are not changed, so a path that carries data is still sent as written.
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
- Updated dependencies [ffc0d09]
  - @tupik/core@1.11.0

## 0.10.0

### Minor Changes

- 784f4c2: Opt-in incremental prerender: `tupikPages({ incremental: true })` (or the path of the cache folder) keeps the pages of the last build and reuses the ones that did not change.
  
  - A page takes part by declaring `definePage({ prerenderKey })`: a string, or a function of the parameter set, that changes whenever what the page shows changes. A page without a key always renders; a path is never reused for its address alone.
  - A stored page is reused only by a build with the same fingerprint (every file of the server bundle, the client manifest, the lock file, the version of `@tupik/pages`, the Node.js version and the base path) and only while its stored body matches its hash. So a change to code, options or content the bundle imports renders every page, and the key decides page by page only for data read from outside the bundle.
  - A reused page is the same bytes as a rendered one for `checkLinks`, `budgets`, the audit manifest and `preloadIslands`. A cache that is missing, damaged or from another fingerprint falls back to a full render, and a failed build keeps the cache of the last one that passed.
  
  New exported type: `PrerenderKey`. `PrerenderTarget` gained the optional `key`.
- 784f4c2: The audit manifest `tupik-pages.json` is now a route report. Each route also says how it is served and what the build measured:
  
  - `mode`: `static` for a page that declares `prerender`, `dynamic` for a page rendered per request.
  - `cache`: the `cache` of the page (`maxAge`, `staleWhileRevalidate`), listed only when the page sends it (`access: 'public'`).
  - `bytes`: for each of `html`, `css` and `js`, the largest page of the route the build rendered, the same numbers as the bytes table and `budgets`. A route the build did not render has no `bytes`.
  
  The manifest stays `version: 1`: the fields are additive. New exported types: `RouteBytes` and `RouteCache` (`@tupik/pages/vite`).

### Patch Changes

- 784f4c2: Documentation: the README recipe "One build from staging to production" shows how to read per-environment values at runtime (`@tupik/env`, a `/config.json` route answered with `publicEnv`) instead of freezing them with `import.meta.env`, and what stays specific to a build (absolute URLs in prerendered pages, `base`).
- 784f4c2: Documentation: the README recipe "Islands that talk to each other" shows a store in a module both islands import and `CustomEvent` helpers on `document`, with the limits that come with them: hydration order, no store on the server, the global scope of the page and state lost on navigation.
- @tupik/core@1.8.0

## 0.9.0

### Minor Changes

- 6a6672f: Fix the Markdown renderer and prerender file handling:
  
  - An escaped backtick (\`) no longer opens a code span; it renders as a literal backtick, as in CommonMark.
  - Table-of-contents entries now carry the rendered heading text (typography options and inline transforms applied, transformed code spans contributing their raw code text) instead of the raw Markdown source.
  - Prerender now writes an extensionless path whose response is not HTML (for example `/_headers`) as a file at its own path instead of rejecting it; HTML pages keep the directory layout.

## 0.8.0

### Minor Changes

- d2ade24: `Image` takes a ready `srcset`, and `fromManifest(images)` reads one image of the images manifest for it.
  
  - `fromManifest(manifest)` from `@tupik/pages/image` returns a lookup: `image('/img/hero.png')` gives `src`, `width`,
    `height` and, when the build wrote narrower copies, the manifest's `srcset`, to spread into `Image`
    (`<Image {...image('/img/hero.png')} alt="…" sizes="100vw" />`). A key the manifest does not have throws, naming the
    key and a few keys it does have.
  - `srcset` on `Image` writes a ready candidate list as it is, after each candidate URL passes the same check as `src`
    (an empty candidate throws). It cannot be combined with `widths`, which still builds the `srcset` from a `loader`.
  - `sizes` is written whenever there is a `srcset`, from `srcset` or from `widths`. Without either, the output is the
    same as before.
  - `ImageSize` and `ImageManifest` are also exported from `@tupik/pages/image`; `@tupik/pages/images` keeps exporting
    them.

## 0.7.0

### Minor Changes

- d86bb4e: `tupikPages({ checkLinks: true })` checks the internal links of the prerendered pages. The build fails, before any
  page is written, when an `href` that starts with `/` or `#` names a page the build did not write or an `id` the
  target page does not have; the error lists each `page -> href` once. Other origins, relative links and links to
  assets are not checked. Off by default; when on, the prerendered files stay in memory until the check passes. The
  check is also exported from `@tupik/pages` as `checkLinks(files, options?)`.
  
  `defineCollection({ llms: true })` together with `tupikPages({ llms: true })` writes llms files after the prerender:
  `llms.txt` (one line per entry with its title, link and description), `llms-full.txt` (every Markdown body) and one
  `llms/<base>/<slug>.md` per entry. Both options are off by default, and either one alone writes nothing.
  `llms: { base }` on the collection sets the prefix of its links; `llmsFiles(entries)` is exported from
  `@tupik/pages/content`.
  
  `islandNameOf` gives an island in a subfolder a name of its own: `islands/admin/UserTable.tsx` is `admin-UserTable`,
  while a file directly in `islands/` keeps its file name; `hydrateIslands` rejects when two files derive the same name,
  naming both. An app that already globs subfolders must pass the prefixed name to `island()`: until then the island
  stays static and the console names it. `tupikPages({ preloadIslands: true })` writes a `<link rel="modulepreload">`
  into each prerendered page for the chunks of its islands and what they import; off by default.
  
  `fieldProps(schema, field)` reads the input attributes of a form field (`type`, `required`, length, range, `pattern`,
  `options`) from the JSON Schema of the schema, and `enhanceForms(root, schema)` validates the forms in the browser
  before the post, marking the invalid fields; the action still validates on the server.
  
  `reportErrors({ dsn })`, from `@tupik/pages/client` and the index, posts the uncaught errors and the unhandled
  rejections of the page to an error collector, as the JSON event of the common error SDKs, authenticated by the public
  key of the DSN; nothing is installed unless it is called, and `errorEndpoint(dsn, endpoint?)` gives the address.
  
  Fix `smartypants` so quotes, dashes and ellipses right after a code span, and quotes right after an emphasis opener,
  are educated.

## 0.6.0

### Minor Changes

- 3f58c65: Three additions to the Vite plugin, all about what a build can prove.
  
  **Audit manifest**
  
  - Every build that prerenders writes `dist/tupik-pages.json`: per page route, its `access` rule, the data classes
    of its props, the forms it takes (`action` and named `actions`, with the classes of each input) and the islands
    the build rendered, with the classified props fields each island received. The file has a stable order and no
    dates.
  - `tupikPages({ audit: { failOnClassifiedIslandProps: true } })` fails when a field classified `pii` or `health` is
    passed to an island, whose props are public JSON in the HTML: the build lists every case after the prerender,
    and the dev server answers such a page with a 500 that names the island and the field. Without the option the
    cases are only listed in the manifest.
  
  **Bytes per route and budgets**
  
  - After the prerender the build prints the `html`, `css` and `js` bytes of every route (not compressed, the
    largest page of a route with parameters). A page without islands shows `0 B` of JavaScript.
  - `tupikPages({ budgets: { html, css, js } })` fails the build when a prerendered page is over a budget, naming the
    page, its route and the kind.
  
  **`target: 'static'`**
  
  - The build fails listing the pages that do not declare `prerender`, and the prerendered pages that take a form
    post. After the prerender `dist/server` is removed, so `dist/client` is the whole site.
  - `prerender` now defaults to on for every target except `workers` (it was on only for `node`, the only other
    target until now).
  
  Schemas in the tests and in the README: the `zod` suite stays, and the same paths (collections, data, page props,
  form actions) are now also covered with `@tupik/schema/builders`.
- aa47ce9: Add `transformCodeSpan` to the Markdown renderer and let a collection's `markdown` be a function of the entry.
  
  `transformCodeSpan(code, context)` replaces an inline code span with your own HTML (called once per span, in document order, with the code as written and the same context `transformInline` gets; `undefined` keeps the default `<code>…</code>`, fenced blocks never reach it, and the span's plain text stays the code as written). The returned HTML is inserted verbatim, so it is trusted like a custom `render`.
  
  `defineCollection({ markdown })` now also accepts a function of `{ slug, data, path }`, resolved once per entry, so the options — including a `transformCodeSpan` dictionary — can come from the frontmatter itself. This covers plugins that rewrite inline code (for example a pronunciation span around each word) without a unified/remark pipeline.

### Patch Changes

- 183f402: README: the examples build their schemas with `@tupik/schema/builders` (`.secret()` and `.pii()` on the field) instead
  of Zod. No code change: `props`, `input` and collection schemas still take any Standard Schema v1.
- @tupik/core@1.6.0

## 0.5.0

### Minor Changes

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
- ee78cf5: Named actions, a declarative page cache and typed links.
  
  - `definePage({ actions: { save, remove } })`: several forms on one page. A form POST to the page URL with
    `?action=<name>` runs that action, with the same checks and results as `action`. A rejected post renders the page
    with `form.action` set to the name, a handled one redirects to the page URL without the parameter, and a name the
    page does not declare answers 404 `UNKNOWN_ACTION`. Every action of a page shares one `access` rule. A page with
    only `action` behaves as before and never reads the parameter.
  - `definePage({ cache: { maxAge, staleWhileRevalidate? } })`: sends `Cache-Control: public, max-age=...` on the
    rendered page. Only a page with `access: 'public'` sends it; any other access rule ignores the option. Without the
    option no header is added.
  - `href(pattern, params)`: the address of a route with its parameters checked at compile time, and
    `tupikPages({ routeTypes: true })`, which writes `src/tupik-routes.d.ts` with the routes of the page files so `href`
    only takes a route that exists. Routing and `ctx.params` do not change.
  - README: a recipe for running a Tupik app in front of a legacy server during a migration.

### Patch Changes

- @tupik/core@1.5.7

## 0.4.0

### Minor Changes

- 352a02c: Pass a context to the Markdown `transformInline` callback: `(source, { path, slug, heading, seen })`. `path` and `slug` come from the new `path`/`slug` Markdown options, and `defineCollection` sets them per entry (the file's key in `files` and its slug); `heading` is true for a heading's text; `seen` is a `Set` shared by every call of one document, for acting on the first mention only. One-argument callbacks keep working, and output without a transform is unchanged.

### Patch Changes

- bab5634: Document the `smartypants` and `transformInline` Markdown options in the README.

## 0.3.0

### Minor Changes

- ca33ce2: Add `smartypants` and `transformInline` options to the Markdown renderer: educate quotes, dashes and ellipses in prose (with `{ dashes: false }` to keep `--`/`---` as written), and rewrite each inline source before link parsing so consumers can linkify terms without a remark/rehype pipeline. Code spans, URLs, link destinations and footnote labels are untouched.

## 0.2.8

### Patch Changes

- dc97176: Syntax highlighting with no dependency. `@tupik/pages/highlight` exports `highlight(code, language)`, `canHighlight` and `HIGHLIGHT_LANGUAGES`: a small linear lexer per language (Rust, TypeScript and JavaScript, Bash, TOML, YAML, JSON, HTML, CSS, Python, Go, SQL) that wraps tokens in `<span class="tok-*">`. Markdown takes `highlight: true` to color fenced code and mark `data-language` on `<pre>`. `@tupik/ui` styles the `tok-*` classes with new `--tk-code-*` tokens for both themes.
- 7f49d29: Markdown renderer:
  
  - Reference links (`[text][label]` with `[label]: url "title"`), underlined headings (`===` and `---`), indented code blocks and entities (`&copy;`, `&#169;`, `&#x2014;`) now render as in CommonMark; HTML comments are dropped.
  - Many headings with the same text no longer slow rendering down: picking a free id for each repeat is constant time (20,000 repeats went from 17 s to under 200 ms).
  - `***text***` nests strong inside emphasis instead of crossing the tags, emphasis never wraps half of another tag, and link and image URLs may hold balanced parentheses such as `/wiki/Rust_(language)`.

## 0.2.7

### Patch Changes

- 691c30f: The built-in Markdown renderer covers CommonMark and GFM with no other package: nested and loose lists, task lists, strikethrough, footnotes, `<https://...>` and bare URLs, backslash escapes, hard breaks, thematic breaks, tilde and longer fences, and a `title` on fenced code (`<pre data-language data-title>`). `html: ['details', 'summary', ...]` allows safe elements, rebuilt with safe attributes and always closed; `slugs: 'github'` gives the heading ids of GitHub, Astro and rehype-slug. Output is checked against micromark and every scan stays linear on hostile input.
- Updated dependencies [60c22c6]
  - @tupik/core@1.5.6

## 0.2.6

### Patch Changes

- 0c72461: Collection entries carry `body`, the Markdown as written without the frontmatter, for `.md` copies of a page and `llms-full.txt`.

## 0.2.5

### Patch Changes

- 7baa57e: Frontmatter is read as YAML 1.2 (core schema): nested maps and lists of objects reach the schema intact, while `yes`, `no` and dates stay strings. Explicit tags, non-string keys, `.inf`/`.nan` and more than 20 aliases are errors that name the file. A custom `render` of a content collection now receives `{ slug, data }` as its second argument, with the validated data typed from the schema.

## 0.2.4

### Patch Changes

- 13cb3d3: Add `createPages({ htmlFiles: 'file' })`, which writes each prerendered page as `<path>.html` (so `/about` is `about.html`, for hosts without `html_handling` such as Cloudflare Pages). `withStatic` serves either layout. Script files accept `async` and `crossorigin`.

## 0.2.3

### Patch Changes

- 1ac4330: `PageHead.scripts` takes inline scripts in its type again, as before 0.2.2: a global head declared as `PageHead` with `{ inline }` compiles again. The rule is unchanged and still checked at startup: page and layout heads take only script files at a path on the site. `GlobalHead` stays as a name for the same shape, and `InlineScript` is exported.

## 0.2.2

### Patch Changes

- f7a806f: `@tupik/pages`: `defineCollection` takes `unknownFields: 'error' | 'strip'`. With `'error'`, a frontmatter field the schema does not declare throws at startup, naming the file and the field; the default is `'error'` in dev and `'strip'` otherwise, so production builds keep working. `draft` is never reported.
  
  A custom `render` in `defineCollection` may return `{ html, toc }` as well as a string, so the table of contents can come from your own Markdown pipeline. The README documents a synchronous remark/rehype example and the sanitizing duty that comes with a custom renderer.
  
  Page and layout heads accept `scripts` as `{ src, type?: 'module' }` files whose `src` is a path on the site starting with `/` (not `//`). Inline scripts stay in the global `createPages({ head })`, which is now typed as `GlobalHead`; page and layout heads reject them at compile time and at runtime. Scripts from the global head, layouts and the page accumulate in that order.
  
  `@tupik/ui`: the README gains a versioning and stability section.
- 7552991: Add a `headers` option to `createPages` for security headers. The app adds them to every response it renders, and the static build writes them to `_headers`. Add `prefetchRules: 'header'` to serve the speculation rules as `/speculation-rules.json` and announce them with a `Speculation-Rules` header, so prefetch works under a strict `script-src`.

## 0.2.1

### Patch Changes

- 6a0383f: Affixed route parameters (`[slug].md`) also refuse a percent-encoded slash or backslash (`%2F`, `%5C`), now that the core keeps those encoded inside parameters.
- f2a52ee: A rejected form post no longer renders the page for a caller the page `access` would refuse. When `action.access` is looser than the page `access` (for example a `'public'` action on an `'authenticated'` page), a validation failure or `actionError` now answers `{ code: 'INVALID_FORM', errors }` as JSON with its status, without running the loader.
  
  The Markdown renderer is safe on hostile input: blockquotes nest at most 32 levels (deeper `>` stay as text) instead of overflowing the stack, and link, image and emphasis parsing no longer backtracks quadratically. A link label can no longer contain `[`, so `[a [b](/c)` links only `b`.
  
  An island rendered inside another island now throws on the server with a clear error, since nested islands cannot hydrate.
  
  `hydrateIslands` marks an element as pending before loading its module, so overlapping calls hydrate it once. A lazy island module that fails to load is logged with `console.warn` and leaves its island static instead of rejecting the call or raising an unhandled rejection.
  
  Form fields named `constructor`, `toString` or `__proto__` are read as plain values and no longer meet `Object.prototype`.
  
  `DocumentParts.title` and `lang` are documented as raw text to escape in a custom `document`.
  
  Inline global scripts also escape `<!--`, so they cannot swallow the rest of the page.
  
  Content collections refuse a duplicate slug whatever the order of the files, drafts included.
  
  A failing page is logged as `name: message` (with the stack only in `dev`), never as the whole error object.
  
  New tests check that hostile island props stay escaped in `data-props` and round-trip through `JSON.parse`.
- Updated dependencies [6a0383f]
  - @tupik/core@1.5.4

## 0.2.0

### Minor Changes

- 357f388: Support literal affixes around a parameter in a file name (`[slug].md`, `[slug].pt-BR.md`, `og-[id].png`), dispatching between files that share a router pattern and filling the suffix during prerender. Layouts can now contribute `<head>` tags with `defineLayout(Component, { head })`, merged global → outer layouts → inner layouts → page.
  
  Heads are stricter and merge predictably: `<html>` attribute names starting with `on` are refused everywhere (they would run as inline script), links are deduplicated by `rel` and `href` with the later one replacing in place, and prerendering refuses `.`/`..`/empty parameter values and validates paths before fetching.

### Patch Changes

- @tupik/core@1.5.2

## 0.1.0

### Minor Changes

- 7a080d5: Markdown gains GFM tables, lazy images, optional heading ids and a table of contents; collections expose `toc` and accept Markdown options.
  
  `createPages` accepts `redirects`, answered with 308 at runtime and written as `_redirects` by the static build, and `sitemap`, which writes `sitemap.xml` with every prerendered page.
- 7a080d5: Add per-page head and `<html>` attributes, including page styles and canonical metadata.
  
  Layouts now receive the page title, path, params and cut props as `page`.
  
  Static builds support non-HTML files through `staticPaths`, and a `_404` page becomes `404.html`.
  
  Add trailing-slash policy, global `htmlAttrs` and `head` (with `links` and `scripts`), and document the CSS-in-an-app pattern.

### Patch Changes

- @tupik/core@1.5.1
