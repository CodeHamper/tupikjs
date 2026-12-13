# @tupik/pages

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
