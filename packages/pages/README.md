# @tupik/pages

**Preact SSR + islands on Tupik routes.** Every page is a `GET` route with required `access`, and its loader output is
cut to the declared `props` schema: undeclared fields are dropped and `secret` data-class fields never reach the HTML
(`pii`/`health` are rendered but auditable). A Vite plugin wires the client, and deployment targets Node or
Cloudflare Workers.

> **Published on npm as `@tupik/pages`.** The package is in `0.x`: a minor release may change the API while the MVP
> settles, and the [CHANGELOG](https://github.com/CodeHamper/tupikjs/blob/main/packages/pages/CHANGELOG.md) lists every change.

## Install

```bash
npm install @tupik/pages @tupik/core preact
npm install -D vite
```

## Quick start

```ts
// src/app.ts
import { createApp } from '@tupik/core';
import { createPages } from '@tupik/pages';
import assets from 'virtual:tupik-pages/assets';

const pages = createPages({
  pages: import.meta.glob('./pages/**/*.tsx', { eager: true }),
  assets,
  title: 'My site',
  dev: import.meta.env.DEV,
});

// `authenticate` turns the request into a principal (or null); required by pages with access 'authenticated'.
export const app = createApp({ authenticate: (ctx) => findSession(ctx.cookie('session')) })
  .register(pages)
  .notFound(pages.notFound);
```

The examples in this file build their schemas with `@tupik/schema/builders` (`import * as s`), a small closed set
with no validator library behind it, and what the `create-tupik` themes use. Schemas are any Standard Schema v1, so
Zod, Valibot and others work the same way: use one where a field needs a `refine` or a `transform`, which the builders
leave out.

```tsx
// src/pages/users/[id].tsx
import { definePage } from '@tupik/pages';
import * as s from '@tupik/schema/builders';

const Props = s.object({ id: s.string(), name: s.string(), email: s.string().pii(), passwordHash: s.string().secret() });

export default definePage({
  access: 'authenticated',
  props: Props,
  load: async (ctx) => {
    const user = await db.user(ctx.params['id'] ?? '');
    if (!user) return new Response('Not found', { status: 404 }); // `ctx.redirect(...)` also short-circuits
    return user; // `passwordHash` is marked `secret`: removed before rendering (dev mode throws instead)
  },
  component: (user) => <h1>{user.name}</h1>,
});
```

```ts
// vite.config.ts
import { tupikPages } from '@tupik/pages/vite';

export default { plugins: [tupikPages()] };
```

```ts
// src/server.ts (Vite server entry / Workers module)
export default { fetch: (r: Request) => app.fetch(r) };
```

See [`examples/pages-preact`](https://github.com/CodeHamper/tupikjs/tree/main/examples/pages-preact) for a complete app.

## `definePage`

```text
definePage({
  access: 'public' | 'authenticated' | Access, // required; runs before `load`, like any Tupik route
  props: StandardSchemaV1,                     // required when `load` is set; output schema the props are cut to
  load: (ctx) => data | Response,              // `ctx.redirect(...)` or any `Response` replaces the page
  component: (props) => VNode,                 // Preact component; `props` = schema output after the cut
  title: string | ((props) => string),         // document title (default: `createPages({ title })`)
  head: PageHead | ((props) => PageHead),      // document head and `<html>` attributes (see below)
});
```

- A page **without** `load` is static; it must not declare `props`.
- `props` uses any **Standard Schema v1** (the builders, Zod, Valibot, …); pass `schemaConverter` for schemas without
  JSON Schema.
- Cutting: undeclared fields are dropped; `secret` fields are removed. `.secret()` and `.pii()` on a builder field
  mark it, and so does `classify(schema, { email: 'pii', passwordHash: 'secret' })` from `@tupik/core` for any schema (`classify(fieldSchema, 'pii')` marks one field). `dev: true`
  validates output and **throws** on a returned secret instead of silently cutting.
- Unknown fields are not rendered; props given to an island are public JSON.

### Page cache

```ts
export default definePage({
  access: 'public',
  cache: { maxAge: 300, staleWhileRevalidate: 3600 }, // seconds
  props: Post,
  load: (ctx) => posts.get(ctx.params['slug'] ?? ''),
  component: PostPage,
});
// Cache-Control: public, max-age=300, stale-while-revalidate=3600
```

- `cache: { maxAge, staleWhileRevalidate? }` sends `Cache-Control: public, max-age=<maxAge>` on the rendered page,
  with `stale-while-revalidate=<n>` when it is set. Both are whole seconds from zero up; `definePage` refuses others.
  Without the option a page sends no `Cache-Control` of its own.
- **Only a page with `access: 'public'` sends it.** Every other rule (`'authenticated'`, optional auth, a custom
  rule) ignores the option and sends no header: that HTML belongs to one caller, and a shared cache must not keep it.
- A public page can still read the request. If its loader looks at a cookie or a header to change the HTML, do not
  set `cache`: the first visitor's version would be served to everyone.
- The header goes on the page as a GET renders it with status 200. It is left out when the loader returns a
  `Response` (a redirect), when the loader sets `Cache-Control` itself (its value is kept), when the response sets a
  cookie, on `_404`/`_500`, on every answer to a form post, and in `dev`.
- It wins over a `Cache-Control` in `createPages({ headers })`, which still covers the pages without `cache`.
- A prerendered page is a file: the static host decides its headers (see `_headers`), and `cache` applies only where
  the app renders the page on request.

## Page head and `<html>`

```ts
export default definePage({
  access: 'public',
  head: {
    description: 'Server-rendered pages with Preact.',
    canonical: 'https://tupik.org/pages',
    alternates: [{ hreflang: 'pt-BR', href: 'https://tupik.org/pt/pages' }],
    meta: [
      { property: 'og:type', content: 'website' },
      { name: 'theme-color', content: '#0a0f1c', media: '(prefers-color-scheme: dark)' },
    ],
    styles: ['/pages.css'],
    htmlAttrs: { lang: 'pt-BR', 'data-theme': 'dark' },
    bodyAttrs: { class: 'docs' },
    jsonLd: { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Tupik', url: 'https://tupik.org' },
  },
  component: Page,
});
// or head: (props) => ({ ... })
```

- `description`, `canonical`, `alternates` and `meta` become meta and link tags in the head. `meta` accepts
  `{ name, content }` or `{ property, content }`, each with an optional `media` query; a later head replaces a tag
  only when the name (or property) and the `media` both match, so a light and a dark `theme-color` coexist.
- `styles` adds a `<link rel="stylesheet">` after the global `assets.styles`.
- `htmlAttrs` go on `<html>`; a `lang` there wins over `createPages({ lang })`. `bodyAttrs` go on `<body>` under the
  same rules, and a later head wins per attribute.
- `jsonLd` takes one object or an array and writes one `<script type="application/ld+json">` per object; heads
  accumulate them, global first. It is a data block, which the browser never runs, so it is allowed in a page or
  layout head; every `<` is escaped (`\u003c`), so a value cannot close the tag. The value must be a plain object
  that `JSON.stringify` can carry. `jsonLdGraph(nodes)` puts several nodes in one schema.org `@graph`: each needs an
  `@id`, a repeated one throws, and nodes refer to each other with `{ '@id': ... }`:

  ```ts
  jsonLd: jsonLdGraph([
    { '@id': 'https://tupik.org/#site', '@type': 'WebSite', name: 'Tupik', publisher: { '@id': 'https://tupik.org/#org' } },
    { '@id': 'https://tupik.org/#org', '@type': 'Organization', name: 'Tupik', url: 'https://tupik.org' },
  ])
  ```
- `links` adds `<link>` tags (favicon, font preload, manifest): `{ rel, href, type?, as?, crossorigin?, sizes?, media? }`,
  with `rel` validated `/^[a-z][a-z0-9 -]*$/`. Two links are the same only when both `rel` and `href` match, so a
  `preload` and a `stylesheet` for one URL are different links.
- `scripts` in a page head links script files only: `{ src, type?: 'module', async?, crossorigin? }`, where `src` is a path on the site that
  starts with `/` (`//host/x.js`, `/\host/x.js` and `https://...` are rejected). Inline code is refused: it belongs to
  the global head, so a page loads only the modules it names. A layout head takes the same rule.
- Every value is escaped. Attribute names must match `/^[a-z][a-z0-9-]*$/` and may not start with `on` (an inline
  event handler would run as script); `definePage` rejects others, and a function result is validated when the page
  renders.
- A custom `document` receives the escaped attributes as `DocumentParts.htmlAttrs` and `DocumentParts.bodyAttrs`
  (write `<body${parts.bodyAttrs}>`; one that ignores `bodyAttrs` drops them).

## Global head and `<html>` attributes

```ts
const pages = createPages({
  pages: import.meta.glob('./pages/**/*.tsx', { eager: true }),
  lang: 'en',
  htmlAttrs: { 'data-app': 'tupik' },
  head: {
    description: 'Shared description',
    styles: ['/shared.css'],
    links: [{ rel: 'icon', href: '/favicon.ico' }],
    scripts: [
      { src: '/analytics.js', type: 'module' },
      // An external tag, such as the AdSense loader (replace the placeholder with your client id).
      { src: 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-XXXXXXXXXXXXXXXX', async: true, crossorigin: 'anonymous' },
    ],
  },
});
```

- `createPages({ htmlAttrs })` is the global equivalent of `PageHead.htmlAttrs`; it is merged with the page one, and
  the page wins. A `lang` in the page head wins over the global one and over `createPages({ lang })`. The same name
  rules apply: names starting with `on` are refused.
- `createPages({ head })` is a `PageHead` applied to every page. `description` and `canonical` from the page win;
  layout heads (`defineLayout(Component, { head })`) sit between the global head and the page head. `alternates`,
  `meta`, `styles` and `links` accumulate in order (global, outer layouts, inner layouts, page); a repeated meta key
  keeps the later value in place, a repeated style URL is dropped, and a link with the same `rel` and `href` is
  replaced by the later one in place. `scripts` accumulate in the same order: global, then layouts from the outside in, then the page.
- `async` (a boolean attribute) and `crossorigin` (`'anonymous'` or `'use-credentials'`) apply to script files in any head,
  page, layout or global. They do not change the `src` rules of their scope, and inline code refuses them.
- Inline `scripts` are accepted only here, because they are application code rather than page data. They get `</` and
  `<!--` escaped, so they cannot close the tag or swallow the rest of the page. Script files listed here load on every
  page; to load a module on some pages only, see the recipe below.
- A custom `createPages({ document })` receives `head` and `htmlAttrs` already escaped, but `title` and `lang` as raw
  text: write them with `escapeHtml(parts.title)`, since a title can come from loader props.

### Vanilla modules on some pages

An app with many small scripts does not need a `<script>` per page. Link one loader globally and let it import a module
only where the page has the module's marker:

```ts
const pages = createPages({
  pages: import.meta.glob('./pages/**/*.tsx', { eager: true }),
  head: { scripts: [{ src: '/loader.js', type: 'module' }] },
});
```

```js
// public/loader.js: a static file that every page loads. Module scripts run after the document is parsed, so the markers exist.
const modules = {
  '[data-quiz]': () => import('/widgets/quiz.js'),
  '[data-gallery]': () => import('/widgets/gallery.js'),
};
for (const [marker, load] of Object.entries(modules)) {
  if (document.querySelector(marker)) load();
}
```

A module that one page always needs goes in that page's own head instead: `head: { scripts: [{ src: '/widgets/quiz.js', type: 'module' }] }`.

## CSS in an app

Import the stylesheets in both the client and the server entry points so the same URLs end up in `assets.styles`:

```ts
// src/client.ts
import './styles/global.css';
import './styles/pages.css';

// src/server.ts
import './styles/global.css';
import './styles/pages.css';
import { createPages } from '@tupik/pages';

export const pages = createPages({
  pages: import.meta.glob('./pages/**/*.tsx', { eager: true }),
  assets: {
    styles: ['/assets/global.css', '/assets/pages.css'],
  },
});
```

The Vite plugin collects the imported CSS into `virtual:tupik-pages/assets`, so `assets.styles` lists the built URLs and
`renderPage` emits a `<link rel="stylesheet">` for each of them before the page's own `head.styles`.

## File routing

Pages directory: `src/pages` (keys are `import.meta.glob` keys; `createPages({ root })`, default `/pages/`).
Extensions `.tsx .jsx .ts .js .mts .mjs`. Static routes sort before params before wildcards; duplicates are refused.

| File | Route |
| --- | --- |
| `pages/index.tsx` | `/` |
| `pages/about.tsx` | `/about` |
| `pages/users/index.tsx` | `/users` |
| `pages/users/[id].tsx` | `/users/:id` |
| `pages/docs/[...path].tsx` | `/docs/*path` (wildcard, last segment only) |
| `pages/docs/[slug].md.tsx` | `/docs/:slug.md` (literal suffix in the same segment) |
| `pages/docs/[slug].pt-BR.md.tsx` | `/docs/:slug.pt-BR.md` (longest suffix wins) |
| `pages/og-[id].png.tsx` | `/og-:id.png` (literal prefix and suffix) |
| `pages/users/[id]/posts.tsx` | `/users/:id/posts` |
| `pages/_layout.tsx` | layout of the folder (`defineLayout`), not a route |
| `pages/_404.tsx`, `pages/_500.tsx` | error pages, not routes |
| `pages/_components/*` | **not routes** (`_`-prefixed skipped) |
| `pages/(marketing)/about.tsx` | `/about` (route group `(…)` skipped in URL) |

A segment can mix literal text with **one** `[param]`, never a wildcard (`[slug].md`, `og-[id].png`). Files that share
the router pattern (`[slug]`, `[slug].md`, `[slug].pt-BR.md`) are dispatched to the most specific suffix, then prefix,
and the bare parameter last; a value that matches none answers 404. The parameter the page receives has the literal
affixes removed. An extension path keeps its shape and never gains a trailing slash.

## Typed links (`href`)

```ts
import { href } from '@tupik/pages';

href('/blog/:slug', { slug: 'hello world' }); // '/blog/hello%20world'
href('/docs/*path', { path: 'guide/install' }); // '/docs/guide/install' (a wildcard keeps its slashes)
href('/docs/:slug.md', { slug: 'intro' }); // '/docs/intro.md'
href('/about'); // '/about'

href('/blog/:slug'); // compile error: `slug` is missing
href('/blog/:slug', { slug: 'a', id: 'b' }); // compile error: `id` is not a parameter of the pattern
```

`href(pattern, params)` fills a route pattern, the one in the right column of the table above, and encodes each
value. The parameter names are read from the literal pattern by the type system (`PatternParams<'/users/:id'>` is
`{ id: string }`), so a missing, misspelled or extra parameter does not compile. At run time a missing or empty
value and a `.` or `..` value throw, as in `fillPattern`.

On its own `href` accepts any string as the pattern. To also refuse a route that does not exist, let the Vite plugin
write the routes of the app:

```ts
// vite.config.ts
tupikPages({ routeTypes: true });
```

It reads the `.tsx` files of `src/pages` and writes `src/tupik-routes.d.ts`, with the routes sorted:

```ts
export type RoutePattern =
  | '/'
  | '/blog/:slug'
  | '/docs/*path';

export interface RouteParams {
  readonly '/': Record<never, never>;
  readonly '/blog/:slug': { readonly slug: string };
  readonly '/docs/*path': { readonly path: string };
}

declare module '@tupik/pages' {
  interface RegisteredRoutes extends RouteParams {}
}
```

With that file in the `include` of the tsconfig, `href('/blgo/:slug', ...)` is a compile error everywhere, and
`RoutePattern` and `RouteParams` can be imported for your own helpers
(`import type { RoutePattern } from './tupik-routes.js'`). The file is written when a build or the dev server
starts and again in dev when a page file is added or removed; a file that would not change is not touched. Commit
it, so `tsc` passes on a checkout that has not run Vite yet.

| `routeTypes` option | Default | Purpose |
| --- | --- | --- |
| `pages` | `'src/pages'` | The pages folder, relative to the Vite root. |
| `file` | `'src/tupik-routes.d.ts'` | The declaration file to write; it must end in `.d.ts`. |
| `extensions` | `['.tsx']` | Extensions of the page files: list the ones your `import.meta.glob` matches. |

Without Vite, `routeTypes(files, root)` from `@tupik/pages` returns the same text for the keys of the pages glob.

What it does not do:

- **Locales.** The patterns have no locale: with `i18n` each one is served under every locale prefix, and `href`
  gives the address in the default locale when it is not prefixed. Add the locale with `localePath`:
  `localePath(href('/blog/:slug', { slug }), 'pt', i18n)` is `/pt/blog/...`. `locale` is not a parameter of `href`.
- **Trailing slash.** The result is the filled pattern. With `trailingSlash: 'always'`, wrap it in
  `canonicalPath(href(...), 'always')`, or let the redirect of the app add the slash.
- **Only page files.** Routes registered on the app by hand, `redirects` and `staticPaths` are not in the generated
  file. The scan goes by folder and extension, so it lists a `.tsx` file of the pages folder that your glob leaves
  out, and misses a route when `createPages({ root })` and the `pages` option point at different folders.
- **Loose values.** A pattern typed as `string` is not checked. An extra parameter is refused in an object literal
  only, which is how TypeScript checks excess properties; at run time an extra one is ignored. A name used twice in
  a pattern (`/a/:id/b/:id`) is one parameter, filled in both places. Values are strings: convert a number yourself.
- `ctx.params` in loaders and actions keeps its type; the generated file does not change any request.

## Islands

```tsx
// src/islands/Counter.tsx
import { useState } from 'preact/hooks';
import { island } from '@tupik/pages';

export default island('Counter', function Counter() {
  const [n, setN] = useState(0);
  return <button onClick={() => setN(n + 1)}>{n}</button>;
});
// island(name, Component, { hydrate: 'load' | 'idle' | 'visible' | 'media' | 'only', media? })
```

```tsx
<Counter /> // renders <tupik-island data-island="Counter" data-props="{...}">…SSR HTML…</tupik-island>
```

```ts
// src/client.ts
import { hydrateIslands } from '@tupik/pages/client';

hydrateIslands(import.meta.glob('./islands/*.tsx')); // module per island name; lazy or `{ eager: true }`
```

- SSR output plus a small hydration call; **pages without islands ship no island JavaScript** (only `assets.always`).
- Island props must be plain JSON; `children` cannot be passed; secrets are already cut before props reach an island.
- `hydrate: 'only'` is the client-only island (Astro's `client:only`): the server writes
  `<tupik-island data-island="Chart" data-props="{...}" data-hydrate="only"></tupik-island>` and never runs the
  component, so it may read `window` or `localStorage` at render; the client mounts it as soon as its module loads.
  The props are serialized the same way. The wrapper is empty until then: reserve its space in CSS (the tag is
  `display: contents`, so size a parent) if the page must not shift.
- Islands cannot nest: an island rendered inside another throws on the server, because each one hydrates as its own
  root. Render the inner one next to it, or use its plain component (`Inner.component`) inside the outer island.
- A lazy island module that fails to load is logged with `console.warn` and its island stays static; the others still
  hydrate. Overlapping `hydrateIslands` calls hydrate each element once.
- `assets.scripts` (client entry) is added only to pages that rendered an island; `styles` always; `always` always.

The client finds the module of an island by the name its file derives (`islandNameOf`), which must be the name given
to `island()`. A file directly in `islands/` is its name without the extension: `islands/Counter.tsx` is `Counter`.
With a glob that also matches subfolders (`import.meta.glob('./islands/**/*.tsx')`), a file in a subfolder is
prefixed with its folders, joined by `-`: `islands/admin/UserTable.tsx` is `admin-UserTable`, so two files with the
same name in different folders stay apart. Characters a name cannot have are dropped (`Chart.client.tsx` is
`Chartclient`), and a name that would not start with a letter gets the prefix `island-` (`islands/3d/Viewer.tsx` is
`island-3d-Viewer`). Two files that derive the same name make `hydrateIslands` reject, naming both:
`tupik-pages: duplicate island name "admin-Table" (./islands/admin/Table.tsx, ./islands/admin-Table.tsx); rename one of the files`.

`tupikPages({ preloadIslands: true })` writes a `<link rel="modulepreload">` into each prerendered page for the
chunks of the islands that page renders: the chunk of each island and the chunks it imports, each once, in the order
the page uses them, right before `</head>`. The browser fetches them while it parses the page, instead of after the
client entry ran. Off by default, and the pages are then written exactly as before. Only a build writes the links
(they come from the client manifest), an island of an eager glob has no chunk of its own to preload, and a page with
islands and no `</head>` (a custom `document`) fails the build, naming the page. The list is exported from
`@tupik/pages` as `islandPreloads(manifest, islands, base?)`.

### Islands that talk to each other

Each island hydrates as its own root, so two islands share nothing through the component tree. They are still
modules of one client bundle: a module both import is one instance in the page. Keep the shared state there.

```ts
// src/islands/cart-store.ts
import { useEffect, useState } from 'preact/hooks';

type Listener<T> = (value: T) => void;

export function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<Listener<T>>();
  return {
    get: (): T => value,
    set(next: T): void {
      value = next;
      for (const listener of listeners) listener(value);
    },
    subscribe(listener: Listener<T>): () => void {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

/** The value of a store. `initial` is what the server rendered: the first client render must give the same HTML. */
export function useStore<T>(store: ReturnType<typeof createStore<T>>, initial: T): T {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    setValue(store.get()); // what changed before this island hydrated
    return store.subscribe(setValue);
  }, [store]);
  return value;
}

export const cartCount = createStore(0);
```

```tsx
// src/islands/AddToCart.tsx
export default island('AddToCart', function AddToCart() {
  return <button onClick={() => cartCount.set(cartCount.get() + 1)}>Add</button>;
});

// src/islands/CartBadge.tsx: the count of the server comes as a prop, later changes from the store
export default island('CartBadge', function CartBadge({ count }: { count: number }) {
  return <span>{useStore(cartCount, count)}</span>;
});
```

A `CustomEvent` on `document` does the same without a shared import, and also reaches code that is not an island
(a vanilla script of the page, an analytics snippet):

```ts
// src/islands/cart-events.ts
const CART_CHANGED = 'shop:cart-changed'; // prefixed: event names are global to the page

export interface CartChanged {
  readonly count: number;
}

export function emitCartChanged(detail: CartChanged): void {
  document.dispatchEvent(new CustomEvent<CartChanged>(CART_CHANGED, { detail }));
}

/** Subscribes, and returns the function that unsubscribes: call it from the cleanup of `useEffect`. */
export function onCartChanged(listener: (detail: CartChanged) => void): () => void {
  const handle = (event: Event): void => {
    const detail: unknown = (event as CustomEvent<unknown>).detail;
    // Any script of the page can dispatch this name: check the shape before using it.
    if (typeof detail === 'object' && detail !== null && typeof (detail as CartChanged).count === 'number') listener(detail as CartChanged);
  };
  document.addEventListener(CART_CHANGED, handle);
  return () => document.removeEventListener(CART_CHANGED, handle);
}
```

- **Hydration order is not fixed.** An island marked `idle`, `visible` or `media` hydrates later, and one that never
  scrolls into view never does. An event fired before an island subscribed is gone: that is why the store keeps the
  current value and `useStore` reads it on mount. With events alone, keep the last value somewhere an island that
  arrives late can read.
- **The server has no store.** A module of the server is shared by every request, so never write to a store while
  rendering on the server (only in an effect or an event handler). The first value comes from the page as props,
  and the first client render must match the server HTML: `useStore` starts from the prop and reads the store only
  after hydration.
- **Global scope.** The store and the events live in the page: every island and every script of it can read and
  write them, extensions included. Put nothing there that island props could not carry (they are public JSON too),
  prefix event names, and treat `detail` as input.
- **Navigation resets it.** Each page is a document: after a link is followed the module state starts again. State
  that must survive goes to the server (a cookie, a session) or to `sessionStorage`, read in an effect.
- An island of an eager glob and one of a lazy glob are still one bundle: the shared module is evaluated once.

### Reporting browser errors (`reportErrors`)

`reportErrors` posts the uncaught errors and the unhandled promise rejections of the page to an error collector that
accepts the JSON event of the common error SDKs. It is opt-in: call it from the client entry only when the build has
a DSN.

```ts
// src/client.ts
import { hydrateIslands, reportErrors } from '@tupik/pages/client';

const dsn = import.meta.env.PUBLIC_ERRORS_DSN; // https://<key>@<host>/<projectId>; unset = no reporting
if (dsn) reportErrors({ dsn });

hydrateIslands(import.meta.glob('./islands/*.tsx'));
```

- The key in a DSN is public by design: it is made to live in the browser, and the collector limits the rate per
  key and revokes it by rotation. Reading it from a build variable lets you rotate it without a commit. With Vite,
  add `PUBLIC_` to `envPrefix` (or name the variable `VITE_…`) so that it reaches the client.
- Without the variable the helper is never called: no listener, no request. `reportErrors({ dsn, enabled: false })`
  and a call on the server do nothing too. A malformed DSN throws a `TypeError` that names the expected format.
- Each event is one `POST` to `<host>/api/<projectId>/store/?sentry_key=<key>`, sent without credentials, with the
  address of the page, the message and `tags.source`; the stack goes as the string the browser gave, in
  `extra.stacktrace`. No cookies, headers, referrer or DOM content are read.
- **Query and fragment are removed.** Every address in the event loses its fragment and its query string: the page
  address in `request.url`, and the URLs inside `message` and `extra.stacktrace` (a `?token=` in a `fetch` error, a
  frame of a script). The line and column of a stack frame stay. The fragment is never sent, because a token often
  sits there (`#access_token=`). `reportErrors({ dsn, includeQuery: true })` keeps the query, still without the
  fragment; use it only when the query holds nothing private.
- **Paths are sent as they are.** A path can carry data too (`/users/ana@example.com`, `/reset/<token>`), and a message
  may quote text from the page. Keep such values out of the URL, or stop reporting from that page. Whether to report
  from a page at all is your call.
- A failed request is dropped, without a retry, and never breaks the page. The same message from the same source
  within two seconds is sent once. `endpoint` replaces the base address (a relay or a self-hosted collector), and
  the returned function removes the two listeners.

## Layouts and error pages

```tsx
// src/pages/_layout.tsx: wraps every page in pages/ and below; nested layouts wrap from the outside in
import { defineLayout } from '@tupik/pages';

export default defineLayout(({ children, page }) => (
  <main data-title={page.title} data-path={page.path}>
    {children}
  </main>
));
// or a layout that also contributes head tags:
export default defineLayout(Main, {
  head: (page) => ({ styles: [`/layout${page.path}.css`] }),
});
```

- `page` is `{ title, path, params, props }`: the resolved title, the request path, the route params and the
  loader output already cut to the props schema (`{}` for a static page). Layouts that only use `children` keep
  working unchanged.
- `defineLayout(Component, { head })` accepts a fixed `PageHead` or `(page) => PageHead`, with the same `page` the
  component receives. Heads merge global → outer layout → inner layout → page: `styles` and `links` accumulate in
  that order; a repeated style URL is dropped, and a link with the same `rel` and `href` is replaced by the later one
  in place. The page wins `description`, `canonical`, a repeated `meta` key and `htmlAttrs`. The same validation
  applies. `scripts` in a layout head follow the page rule: script files on the site, and inline code is rejected.
- A `_layout.tsx` without a `defineLayout` default export is a plain shared component and is not applied.
- `pages/_404.tsx` renders for `notFound()` in a loader or action and, with `app.register(pages).notFound(pages.notFound)`,
  for unknown URLs a browser asks for (`Accept: text/html`). API clients still get the JSON 404.
- `pages/_500.tsx` renders when a page throws. The error is logged as `name: message` only (the stack too with
  `dev`), never the whole error object; its message never reaches the HTML.
- Error pages are static pages (no `load`).

## Forms

```tsx
const SignIn = s.object({ email: s.string({ format: 'email' }), password: s.string({ min: 8 }).secret() });

export default definePage({
  access: 'public',
  action: {
    input: SignIn,
    // access: defaults to the page access
    handle: async (ctx, { email, password }) => {
      if (!(await auth.signIn(email, password))) return actionError({ _form: 'Wrong email or password' });
      return ctx.redirect('/account', 303);
    },
  },
  component: ({ form }) => <form method="post">…{form?.errors.email?.[0]}…</form>,
});
```

- A POST to the page URL. Cross-site posts get **403** (`Sec-Fetch-Site`, then `Origin`; a request with neither
  carries no browser cookies). Behind a proxy that changes host or scheme, pass `createPages({ origins })`.
- Urlencoded or multipart only (**415** otherwise), at most `formLimit` bytes (default 1 MiB, **413** past it).
  Repeated fields become arrays; files stay `File`.
- `input` validates the fields first. On failure the page renders again with **422** and
  `form: { errors, values }`; `values` never holds fields marked `secret` (passwords).
- `handle` returns a `Response`, `actionError(errors, status = 422)`, or nothing for a **303** back to the page.
- An `action.access` looser than the page `access` (a `'public'` action on an `'authenticated'` page, or any rule the
  package cannot prove covers the page one) never re-renders the page: a rejected post answers
  `{ code: 'INVALID_FORM', errors }` as JSON with the status, so the loader does not run for a caller the page would
  refuse. The same rule, a public page, or an authenticated page with an action that requires a principal still
  re-render the page.
- With cookie sessions, add the `csrf` middleware from `@tupik/middleware` as well.

### Fields and feedback from the schema (`fieldProps`, `enhanceForms`)

The schema of the action can also fill the attributes of each control and check the fields in the browser before the
post:

```tsx
import { fieldProps } from '@tupik/pages';

const Field = ({ field, label }: { field: string; label: string }) => (
  <label>
    {label}
    <input {...fieldProps(SignIn, field)} />
    <span data-error-for={field} />
  </label>
);
// fieldProps(SignIn, 'password') -> { name: 'password', type: 'text', required: true, minLength: 8 }
```

```ts
// src/client.ts
import { enhanceForms } from '@tupik/pages';
import { SignIn } from './schemas';

enhanceForms(document, SignIn);
```

- `fieldProps(schema, field)` reads the JSON Schema of the schema: `type` (`text`, `email`, `url`, `date`,
  `datetime-local`, `number`, `checkbox`, or `select` with `options` for an enum of strings), `required`,
  `minLength`, `maxLength`, `pattern`, `min`, `max` and `step`. An attribute the schema does not state is left out.
  A field the schema does not have, or one no single control holds (an array, a union, a `$ref`), throws an error
  that names it. Spread your own `type` after it where the schema cannot tell (`type="password"`).
- `enhanceForms(root, schema, { onSubmit?, onErrors? })` validates each `<form>` under `root` on submit. Invalid
  fields stop the post: the control gets `aria-invalid` and `aria-describedby`, the first message goes, as text, into
  the `data-error-for` element of the field (or a `<span data-field-error>` created after the control), and the
  first invalid control takes focus. Valid fields post as always; nothing is fetched. It returns a function that
  removes the listeners.
- Both only give feedback before the post. The `input` of the action still validates on the server, and a form
  without the script works the same.

### Named actions

A page with more than one form declares `actions`, and each form posts to the page URL with `?action=<name>`:

```tsx
export default definePage({
  access: 'authenticated',
  props: Notes,
  load: (ctx) => notes.list(ctx),
  actions: {
    save: { input: SaveNote, handle: (ctx, { title }) => notes.save(ctx, title) },
    remove: { input: RemoveNote, handle: (ctx, { id }) => notes.remove(ctx, id) },
  },
  component: ({ items, form }) => (
    <>
      <form method="post" action="?action=save">…{form?.action === 'save' ? form.errors.title?.[0] : null}…</form>
      {items.map((note) => (
        <form method="post" action="?action=remove">
          <input type="hidden" name="id" value={note.id} />
          <button>Remove</button>
        </form>
      ))}
    </>
  ),
});
```

- Each named action is a `PageAction` (`input`, `handle`) with everything above: the same-origin check, the media
  type and size limits, the validation with its own `input`, and the same results from `handle`. The fields of each
  `handle` are typed from the `input` of that action.
- A rejected post renders the page again with `form.action` set to the name, so the page knows which form to fill.
  A handled one answers **303** to the page URL without the `action` parameter (the rest of the query is kept).
- A name the page does not declare answers **404** `{ code: 'UNKNOWN_ACTION' }` before the body is read; so does a
  repeated `?action=`. Names use letters, digits, `_` and `-`.
- `action` and `actions` can live on one page: a post without `?action=` runs `action`. With `actions` alone, a post
  without `?action=` is a 404 as well. A page with only `action` never reads the parameter.
- Every action of a page is the same POST route, so they share **one** `access` rule (each defaults to the page
  `access`); `createPages` throws when two of them differ. For a finer rule per action, check the caller in `handle`.

## Navigation

`createPages({ viewTransitions: true, prefetch: 'hover' | 'eager' })` adds `@view-transition { navigation: auto }` and
speculation rules that prefetch same-origin links (`data-no-prefetch` opts a link out). No JavaScript; unsupported
browsers ignore them.

By default the rules are an inline script, which a CSP allows only with `script-src 'inline-speculation-rules'`.
For a strict `script-src`, set `prefetchRules: 'header'` (it needs `prefetch`):

```ts
createPages({ pages: import.meta.glob('./pages/**/*.tsx', { eager: true }), prefetch: 'hover', prefetchRules: 'header', headers: { 'Content-Security-Policy': "script-src 'self'" } });
```

- The app serves the rules at `/speculation-rules.json` (content type `application/speculationrules+json`) and HTML
  answers with `Speculation-Rules: "/speculation-rules.json"` instead of the script.
- The static build writes the same file to `dist/client`, and `_headers` carries the header, so prerendered pages on
  a static host get it too.
- `createPages` refuses the inline default under a `headers` CSP without `'inline-speculation-rules'`, with a message
  that names `prefetchRules: 'header'`, so prefetch never stops working without a sign.

## Client-side router (`@tupik/pages/router`)

By default every navigation loads a page, and each island is a tree of its own. For a part of the site that works as an
application (an editor, a documentation reader, an account area), `<Router>` renders all the screens as **one Preact
tree** and moves between them without loading a page. The context providers around it are shared by every screen.

```tsx
// src/islands/Reader.tsx
import { island } from '@tupik/pages';
import { Link, Router, useRouter, type RouteDefinition, type RouteProps } from '@tupik/pages/router';
import { createContext } from 'preact';
import { useContext, useState } from 'preact/hooks';

const Saved = createContext<{ slugs: readonly string[]; save: (slug: string) => void }>({ slugs: [], save: () => {} });

function List({ query }: RouteProps) {
  const { slugs } = useContext(Saved);
  return (
    <main>
      <h1>Articles</h1>
      <p>Page {query['page'] ?? '1'}, {slugs.length} saved</p>
      <Link to="/reader/posts/olá">Olá</Link>
    </main>
  );
}

function Post({ params }: RouteProps<'/reader/posts/:slug'>) {
  const { save } = useContext(Saved);
  const { navigate } = useRouter();
  const done = () => {
    save(params.slug);
    navigate('/reader?page=1', { replace: true });
  };
  return (
    <main>
      <h1>{params.slug}</h1>
      <button onClick={done}>Save and go back</button>
    </main>
  );
}

const routes: readonly RouteDefinition[] = [
  { pattern: '/reader', component: List, title: 'Articles' },
  { pattern: '/reader/posts/:slug', component: Post, title: ({ params }) => `Article: ${params['slug']}` },
];

export function Reader() {
  const [slugs, setSlugs] = useState<readonly string[]>([]);
  const save = (slug: string) => setSlugs((old) => [...old, slug]);
  return (
    <Saved.Provider value={{ slugs, save }}>
      <Router routes={routes} notFound={() => <h1>Not found</h1>} />
    </Saved.Provider>
  );
}

export default island('Reader', Reader, { hydrate: 'only' });
```

One page file answers every address of the application, so a reload or a shared link opens the right screen:

```tsx
// src/pages/reader/[...path].tsx: /reader and everything under it
import { definePage } from '@tupik/pages';
import Reader from '../../islands/Reader.js';

export default definePage({ access: 'public', title: 'Reader', component: () => <Reader /> });
```

The Router runs in the browser only, which is what `hydrate: 'only'` gives it. On the server it throws, naming that option.

### Routes

A route is `{ pattern, component, layouts?, title?, meta?, loading?, error? }`, or has [`lazy`](#lazy-routes) in place of `component`. The pattern is the one [`href`](#typed-links-href) takes, with the whole path
(`/reader/posts/:slug`, not `posts/:slug`), and the order of the list does not matter: static text wins over a
parameter, and a parameter over a wildcard, as in [File routing](#file-routing). An invalid pattern, or two that serve
the same addresses, throws a `TypeError`.

The component receives, and `useRouter()` returns to any component inside:

| Name | Value |
| --- | --- |
| `params` | The decoded parameters. `RouteProps<'/posts/:slug'>` types them. |
| `query` | The decoded query. A repeated key has its **first** value here. |
| `searchParams` | The same query as a read-only `URLSearchParams`: `searchParams.getAll('tag')`. |
| `pathname`, `hash`, `url` | As in `location`: percent-encoded, `hash` with its `#`; `url` is the three parts together. |
| `pattern`, `navigate`, `prefetch` | `useRouter()` only. `pattern` is `undefined` when no route matches. |

- `/posts/a` to `/posts/b` keeps the component mounted, with new props; another route mounts a new one, inside the
  [layouts](#nested-layouts) the two have in common.
- One slash at the end of the address is ignored. A wildcard also matches nothing, as `''`.
- An address with a malformed `%` escape or a `..` segment matches no route, and neither does an encoded slash or
  backslash inside a parameter. In a wildcard those stay encoded, as in `ctx.params`.
- Without `notFound`, an address with no route renders nothing.

### Nested layouts

`layouts` lists the components around the screen, from the outermost to the innermost. The ones that two routes have in
common stay mounted when the app moves between them, so a sidebar keeps its open sections, its scroll position and the
text typed in its fields:

```tsx
import { Link, Router, useRouter, type LayoutProps, type RouteDefinition } from '@tupik/pages/router';
import { useState } from 'preact/hooks';

const Home = () => <h1>Home</h1>;
const DocsIndex = () => <h1>Documentation</h1>;
const DocsPage = () => <h1>{useRouter().params['slug']}</h1>;
const Lost = () => <h1>Not found</h1>;

function AppShell({ pathname, children }: LayoutProps) {
  const [open, setOpen] = useState(true);
  return (
    <div class="shell">
      <button aria-expanded={open} onClick={() => setOpen(!open)}>Menu</button>
      <nav hidden={!open}>
        <Link to="/app" aria-current={pathname === '/app' ? 'page' : undefined}>Home</Link>
        <Link to="/app/docs">Documentation</Link>
      </nav>
      <main>{children}</main>
    </div>
  );
}

function DocsLayout({ children }: LayoutProps) {
  const [filter, setFilter] = useState('');
  return (
    <section>
      <input aria-label="Filter" value={filter} onInput={(event) => setFilter(event.currentTarget.value)} />
      {children}
    </section>
  );
}

const routes: readonly RouteDefinition[] = [
  { pattern: '/app', component: Home, layouts: [AppShell] },
  { pattern: '/app/docs', component: DocsIndex, layouts: [AppShell, DocsLayout] },
  { pattern: '/app/docs/:slug', component: DocsPage, layouts: [AppShell, DocsLayout] },
  { pattern: '/app/*path', component: Lost, layouts: [AppShell] }, // not found, inside the shell
];

export const App = () => <Router routes={routes} />;
```

`/app/docs` renders `AppShell > DocsLayout > DocsIndex`. A layout receives the same props as the screen (those of the
current route) plus `children`, and is rendered again with new ones on every navigation. `useRouter()` and `Link` work
in it; `pattern` comes from `useRouter()`.

The two lists are compared from the first item, by component, on a push, a replace, back and forward alike:

| From | To | Stay mounted | Unmounted |
| --- | --- | --- | --- |
| `[Shell, Docs]` | `[Shell, Docs]` | `Shell`, `Docs` | only the screen |
| `[Shell, Docs]` | `[Shell, Admin]` | `Shell` | `Docs` |
| `[Shell, Docs]` | `[Shell]` | `Shell` | `Docs` |
| `[Shell, Docs]` | `[Docs]`, `[]` or no `layouts` | none | both |

- Define each layout once, at the top level of a module. A component created inside another one, or by a call such as
  `layouts: [withSidebar()]` made on every render, is a different component each time and starts again.
- A layout keeps its state across addresses too: `/teams/1` and `/teams/2` share it. To start again, give a `key` to the
  part that depends on the parameter: `<Members key={params['id']} />`.
- Render `children` always in the same place. A layout that hides them, or moves them to another parent, unmounts what
  is inside.
- `notFound` has no layouts. For a not found screen inside the shell, use a wildcard route as above: it is the least
  specific one, so it answers only what no other route does.
- Keep the `h1` in the screen. If the shell has one of its own, the focus would go to it: pass
  `titleSelector="[data-route-title]"` and mark the title of each screen.
- These layouts are not the `_layout.tsx` files of [Layouts and error pages](#layouts-and-error-pages), which the server renders around a
  page. The Router does not read them; the island of the application is inside those of its page file.

### Lazy routes

A route with `lazy` instead of `component` loads its screen the first time it is needed. With `import()`, the build puts
the screen in a script of its own, which the first page does not load:

```tsx
import { Link, Router, type LayoutProps, type RouteDefinition, type RouteErrorProps } from '@tupik/pages/router';

const Shell = ({ children }: LayoutProps) => (
  <div>
    <nav><Link to="/app/reports">Reports</Link></nav>
    <main>{children}</main>
  </div>
);

const Loading = () => <p role="status">Loading…</p>;

const Failed = ({ reset }: RouteErrorProps) => (
  <div role="alert">
    <p>This screen did not load.</p>
    <button onClick={reset}>Try again</button>
  </div>
);

const routes: readonly RouteDefinition[] = [
  { pattern: '/app', component: () => <h1>Home</h1>, layouts: [Shell] },
  // src/screens/Reports.tsx has the component as its default export.
  { pattern: '/app/reports', lazy: () => import('../screens/Reports.js'), layouts: [Shell], title: 'Reports' },
  // A named export: resolve to the component itself.
  { pattern: '/app/reports/:id', lazy: () => import('../screens/Report.js').then((module) => module.Report), layouts: [Shell] },
];

export const App = () => <Router routes={routes} loading={Loading} error={Failed} />;
```

- While the screen loads, the address, `document.title` and the layouts are already those of the new route, and
  `loading` is shown inside the layouts. The `loading` of a route wins over the one of the Router. It receives the props of
  a screen. Without one, nothing is rendered in that place.
- The loader is called once per pattern in each Router: `/reports/1` and `/reports/2` share the screen, and a route that is
  loaded renders at once, without `loading`.
- If the person goes somewhere else before the screen arrives, only the last navigation decides what is shown. What loads
  too late is kept for the next visit, without taking the focus.
- The focus and the scroll wait for the screen, so returning from a route that was still loading puts the focus on the
  title of the screen shown again. The `loading` fallback never takes the focus. Give it a `role="status"`, so it is
  announced. If the `loading` fallback throws, `error` is shown and the navigation ends with `error`; when the screen
  arrives, it replaces the fallback inside the same layouts.
- A route has `component` or `lazy`: with both, or neither, the Router throws a `TypeError`.

A loader that fails, or resolves to something that is not a component, shows [`error`](#errors). The failure is not
remembered: `reset`, or another navigation to the route, calls the loader again. A browser may answer a repeated
`import()` of the same file with the failure of the first; if a retry has to survive that, or a deploy that removed the
old files, offer a reload of the page too.

### Prefetching a screen

`Link` starts loading the screen of a lazy route when the pointer or the focus reaches it, so it is often ready at the
click. `<Link to="…" prefetch={false}>` turns it off for one link. A link with a `target`, a `download` or
`rel="external"` does not prefetch. From code, `prefetch` does the same without navigating:

```tsx
const { prefetch } = useRouter();
useEffect(() => prefetch('/app/reports'), []);
```

It takes the addresses `navigate` takes, and does nothing for a route that is loaded, loading or not lazy. A navigation
joins a prefetch in progress. A prefetch that fails changes nothing on screen and is not given to `onError`: the
navigation loads the screen again and reports what happens then. Only the script is loaded, not the data of the screen.

### Errors

When a screen throws while it renders, or its `lazy` fails, `error` is shown in its place, inside the layouts, which stay
mounted. The same goes for an error of the `loading` fallback, the `title` or the `meta` of a route: `error` is shown inside the
layouts. When a layout throws, `error` is shown outside the layouts of the route: all of them unmount, including healthy
outer ones, and mount again on `reset` or the next navigation. The `error` of a route wins over the one of the Router. It receives the props of a screen plus `error`, what was
thrown, and `reset`, which renders the screen again from its first state, calls the loader again, recomputes the title and
meta or retries the layout. Any navigation clears the error.

`onError` of the Router is the hook for a collector. It is called once per error, with `pattern` (`undefined` for
`notFound`) and `phase`, `'load'` or `'render'`:

```tsx
<Router
  routes={routes}
  error={Failed}
  onError={(error, { pattern, phase }) => collector.capture(error, { pattern, phase })}
/>
```

| `error` | `onError` | An error of a screen, its `loading`, its `title`, its `meta` or a layout |
| --- | --- | --- |
| yes | any | shows `error`, inside the layouts or outside the failed layouts. |
| no | yes | is reported, and nothing is rendered in the place of the screen or layout. |
| no | no | goes to the boundary above the Router or, without one, is thrown and takes the application down. The navigation ends with `error` before the error leaves. |

`ErrorBoundary` is the same thing for any part of a tree, in the Router or not. Put one around the Router for the errors
the Router does not take: when neither `error` nor `onError` is set, an error of a screen, a `title`, a `meta`, a
`loading` fallback or a layout goes there. A boundary inside the Router catches its own errors first. A retry that succeeds puts the focus
on the title of the screen when `focusTitle` allows it.

```tsx
import { ErrorBoundary, Router, type ErrorFallbackProps } from '@tupik/pages/router';

const Crashed = ({ reset }: ErrorFallbackProps) => (
  <div role="alert">
    <p>Something went wrong.</p>
    <button onClick={reset}>Try again</button>
  </div>
);

export const App = () => (
  <ErrorBoundary fallback={Crashed} onError={(error) => collector.capture(error)}>
    <Router routes={routes} error={Failed} />
  </ErrorBoundary>
);
```

- `reset` clears the error, and so does a change of `resetKey` (`<ErrorBoundary resetKey={params['id']} …>`).
- Caught: an error thrown in render, in a lifecycle method, or directly in the body of an effect.
- **Not caught:** an error in an event handler, a timer, a promise or an `async` function, wherever it started. Preact does not see
  it. Handle it in the screen, and let [`reportErrors`](#reporting-browser-errors-reporterrors) send the ones nobody handled.
- An error of the fallback itself goes to the next boundary above.
- The focus does not move to an error: give it `role="alert"`, so it is announced.

### Navigation events and a progress bar

The Router dispatches two events on `window`. Every start is followed by exactly one end:

| Event | When | `detail` |
| --- | --- | --- |
| `tk:navigation-start` | A push, a replace, back or forward changes the path or the query, whether or not the screen has to load. | `from`, `to`, `pathname`, `pattern`, `trigger` (`'push'`, `'replace'`, `'popstate'`) |
| `tk:navigation-end` | The screen is on the page (`loaded`), it failed to load or to render (`error`), or another navigation or the unmount of the Router came first (`cancelled`). | `from`, `to`, `pathname`, `pattern`, `status` |

`from` and `to` are whole addresses (`/app/reports?page=2#top`). There is no event for the **first render**, a move to a
fragment, a prefetch or a `reset`. An error of a `title`, a `meta`, a `loading` fallback, a screen or a layout during the
render of a navigation ends it with `error`, even when neither `error` nor `onError` takes it: the end comes before the error
leaves for a boundary above the Router or is thrown. An error thrown later, as in a passive `useEffect` after the screen
is on the page, arrives after the navigation has already ended with `loaded` and is reported without a second end. The
end of a cancelled navigation comes before the start of the one that replaced it, so a bar needs no counter:

```tsx
import { useEffect, useState } from 'preact/hooks';

export function ProgressBar() {
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    // A screen that is already loaded ends at once: wait a little, so the bar does not flash.
    const start = () => { timer = setTimeout(() => setBusy(true), 150); };
    const end = () => { clearTimeout(timer); setBusy(false); };
    window.addEventListener('tk:navigation-start', start);
    window.addEventListener('tk:navigation-end', end);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('tk:navigation-start', start);
      window.removeEventListener('tk:navigation-end', end);
    };
  }, []);
  return busy ? <progress aria-label="Loading the screen" /> : null;
}
```

Importing `@tupik/pages/router` types both events for `window.addEventListener`. `loaded` is about the screen, not about
the data it goes on to fetch.

### Navigating

```tsx
<Link to="/reader/posts/olá">Olá</Link>
<Link to="/reader?page=2" replace>Next</Link>

const { navigate } = useRouter();
navigate('/reader?page=2', { replace: true, scroll: false });
```

- `Link` is an `<a>` and takes its attributes. It handles a plain left click; a click with Ctrl, Cmd, Shift or Alt,
  another button, `target`, `download`, `rel="external"` and an `onClick` that calls `preventDefault` are left to the
  browser. A `to` that is not a path of the site (`https://…`, `mailto:`, `#top`) renders an ordinary link.
- `Link` treats every path of the site as a screen. For a page outside the Router, use a plain `<a href>`.
- `navigate(to, options?)` takes a path that starts with a single `/`. A full URL, `//host`, another scheme or a
  relative path throws a `TypeError` and changes nothing.
- The back and forward buttons update the screen. A script that calls `history.pushState` itself does not notify the
  Router: use `navigate`.
- `useRouter` and `Link` throw outside a `<Router>`.

### Title, focus and scroll

- `title` sets `document.title` at mount and on every navigation. On a route without one, and when the Router is
  unmounted, the title from before comes back. A `title` that throws is treated as an error of the render.
- When the path changes, the focus moves to the first `h1` or `[data-route-title]` inside the Router, so a screen reader
  announces the new screen and the keyboard continues from there. It does not move on the first render, nor when
  only the query or the fragment changes. Returning from a lazy route that was still loading moves the focus to the
  title when the path changed. A `reset` that brings the screen back puts the focus on the title whenever `focusTitle`
  allows it and that navigation did not pass `focus: false`, including at mount and on a query-only change. The
  `loading` fallback never takes the focus. `titleSelector` picks another element. `focusTitle={false}` turns it off,
  and `navigate(to, { focus })` decides for one navigation. Without it, announce the new screen some other way.
- The title gets `tabindex="-1"` when it has none. Browsers may outline it: style `h1:focus-visible` rather than removing
  the outline of every element.
- A push or replace scrolls to the element of the fragment, or to the top; `{ scroll: false }` keeps the position. On
  back and forward the browser restores it. This is the scroll of the window: a scrolling element inside a layout
  that stays mounted keeps its position, unless the layout resets it (in an effect on `pathname`).

### Document metadata

`meta` of a route describes the document head for its screen: `description` and `robots` meta tags and a `canonical`
link. The Router applies them on every navigation, including back and forward, and puts the head back on a route without
a field and when it unmounts:

```tsx
import type { RouteDefinition } from '@tupik/pages/router';

const routes: readonly RouteDefinition[] = [
  {
    pattern: '/',
    component: Home,
    title: 'Home',
    meta: {
      description: 'Guides for the reader',
      robots: 'index, follow',
      canonical: 'https://example.com/',
    },
  },
  {
    pattern: '/posts/:slug',
    component: Post,
    title: ({ params }) => `Article: ${params['slug']}`,
    meta: ({ params, query }) => ({
      description: `Article ${params['slug']}`,
      canonical: `/posts/${params['slug']}${query['page'] === undefined ? '' : `?page=${query['page']}`}`,
      robots: query['page'] === undefined ? 'index, follow' : 'noindex, follow',
    }),
  },
  { pattern: '/reader', component: List, title: 'Articles' }, // no meta: the document values come back
];
```

- `description` is `<meta name="description" content="...">`, `robots` is `<meta name="robots" content="...">`, and
  `canonical` is `<link rel="canonical" href="...">`. The Router updates the existing element in `<head>` or creates one,
  and patches attributes with DOM APIs, never HTML: a value is written as it is, not escaped or parsed.
- A field the route leaves out, a route without `meta` or no matching route restores what the document had before the
  Router, or removes an element the Router created. Navigating from a route with metadata to one without it never leaks
  the old values. An empty string is a value: it sets `content=""` or `href=""` rather than removing the field.
- `canonical` is accepted as written: a relative path stays relative. The Router does not build a canonical URL from
  `location`; pass the address you want, with the site's origin if the canonical should be absolute.
- `meta` may be a function of `RouteProps`, called as `title` is. It must return the same metadata for the same props. When
  it throws, the error follows the same render path as a `title` that throws (`error`, `onError`, the boundary above the
  Router and `tk:navigation-end` with `error`): no field is applied halfway, and the previous head stays while the error
  is shown. A `title` that throws also leaves the previous metadata in place.
- On unmount the Router restores the title and the metadata elements to their state before the Router, and removes the
  elements it created. It only touches the three elements above; other head elements and attributes are left alone.
- **Limitations:** only `description`, `robots` and `canonical` are supported. There is no Open Graph or Twitter card, no
  `<html lang>`, no JSON-LD, no dates, and no automatic canonical from the URL. `notFound` has no `RouteDefinition`, so
  it has no `meta`; layouts and `_layout.tsx` files do not define metadata either (the server head of `_layout.tsx` is a
  separate mechanism). This component has no server rendering: `meta` only runs in the browser, and one Router per page
  manages the head. `document.title` stays on `title`.

### In a test

[`mountRoute`](#testing-a-component-at-a-route-tupikpagestesting) sets the address, and the Router reads it:

```tsx
// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { mountRoute } from '@tupik/pages/testing';
import { Reader } from './islands/Reader.js';

it('opens an article and goes back to the list', async () => {
  const page = mountRoute(Reader, { route: '/reader/posts/:slug', params: { slug: 'olá' } });
  expect(page.container.querySelector('h1')?.textContent).toBe('olá');

  page.container.querySelector('button')?.click();
  await vi.waitFor(() => expect(page.container.textContent).toContain('Page 1, 1 saved'));
  expect(location.pathname).toBe('/reader');
  page.unmount();
});
```

`matchPath(pattern, pathname)`, `matchRoutes(routes, pathname)` and `parseRouteUrl(url)` are the pure parts. They work in
Node without a DOM: `matchPath('/posts/:slug', '/posts/ol%C3%A1')?.params.slug` is `'olá'`.

### What it does not do

- **No server rendering and no loaders.** The HTML of the page has an empty island until the script runs, and the
  Router never calls the `load` of a page. Screens fetch their own data. Every request still needs its own `access` on
  the server: a screen that is not shown is not protected. For content that search engines read, use ordinary pages.
- **`lazy` loads the component only.** It fetches no data, is not rendered on the server or prerendered, and does not stream.
- The routes are the list you write: page files are not read, and layouts are not loaded on demand.
- `notFound` belongs to the Router, not to a route, and has no `meta`; use a wildcard route for a not found screen inside
  the layouts and with metadata.
- `meta` covers only `description`, `robots` and `canonical`; no Open Graph, Twitter cards, `<html lang>` or JSON-LD.
- One Router per page. A second one does not hear the navigations of the first, and the head metadata is managed by one.
- On the first load the browser looks for the element of the fragment before the screen exists, so it does not scroll to it.
- `viewTransitions` animates page loads, not the navigations of the Router.

## Static generation

```tsx
export default definePage({ access: 'public', prerender: true, component: About });
// dynamic: prerender: () => [{ slug: 'hello' }, { slug: 'world' }]
// with a suffix: pages/docs/[slug].md.tsx writes /docs/hello.md for { slug: 'hello' }
```

After `vite build`, the plugin imports the server bundle and writes each prerendered page to
`dist/client/<path>/index.html`, or to `dist/client/<path>.html` with `createPages({ htmlFiles: 'file' })` (see
[Trailing slash](#trailing-slash)). `withStatic` (and Workers Assets) serve it before the app. Only `access: 'public'`
pages can be prerendered. On by default for `target: 'node'`; set `tupikPages({ prerender: true })` for Workers when
the bundle also loads in Node. `prerenderPaths`, `renderStatic` and `fileOf` are exported for custom pipelines.
A parameter value of `.` or `..` (or an empty one) is refused while filling the URL, and `renderStatic` validates
every path before it fetches, so a path with a `..` segment never reaches the app.

Each file is written as soon as it is rendered, so the build does not hold the whole site in memory, and two paths
that would write the same file stop the build before anything is rendered. Pages render one after the other by
default; `tupikPages({ prerenderConcurrency: 8 })` renders up to that many at once, which helps when loaders wait on
I/O (the render itself is synchronous). The loaders of different pages then run interleaved, so they must not share
mutable state. For a custom pipeline, `renderStatic(fetch, paths, origin, htmlFiles, { concurrency })` returns every
file, and `renderStaticEach` hands each one to a `write` callback and keeps only `{ path, file }`:

```ts
import { collectPrerenderPaths, renderStaticEach } from '@tupik/pages';

const pages = await renderStaticEach((request) => app.fetch(request), await collectPrerenderPaths(), {
  concurrency: 8,
  write: (file) => writeFile(join('out', file.file), file.body), // awaited before that slot takes the next path
});
```

A large site whose data lives outside the bundle can skip the pages that did not change: see
[Incremental builds](#incremental-builds-incremental).

## Static files and `404.html`

`createPages({ staticPaths })` adds paths produced by ordinary app routes to the static build:

```ts
const pages = createPages({
  pages: import.meta.glob('./pages/**/*.tsx', { eager: true }),
  staticPaths: () => ['/llms.txt', '/og/home.png', '/docs/readme.md'],
});
app.get('/llms.txt', () => new Response('...'));
```

- A path with an extension is fetched from the app and written as bytes at the same path, with any content type
  (`/llms.txt`, `/og/home.png`, `/docs/readme.md`).
- A path without an extension answering `200 text/html` is written as `<path>/index.html`; answering any other
  content type is written as bytes at its own path, as in `/_headers`.
- When the app has `_404`, the build also writes `404.html` by requesting an unknown path and accepting only a
  404 HTML response.
- `StaticFile` is `{ path, file, body, contentType }`; `body` is a `string` for HTML and a `Uint8Array` for other
  files. `vite.ts` writes both.

## Trailing slash

```ts
const pages = createPages({ pages: import.meta.glob('./pages/**/*.tsx', { eager: true }), trailingSlash: 'always' }); // default 'never'
```

- `'never'` (default): every canonical URL has no trailing slash; `/about/` answers `308` to `/about`. This is the
  behaviour the site pilot relies on.
- `'always'`: every canonical URL (except `/` and paths with an extension) ends with `/`; `/about` answers `308` to
  `/about/`, preserving the query string. Applies to routes with parameters and to the catchall, whose parameter never
  carries the trailing slash (`/docs/security/` gives `path = "security"`).
- `LayoutPage.path` is the canonical path, and prerendered files, `404.html` and `sitemap.xml` use the canonical form
  (`https://x.dev/about/` in the sitemap with `'always'`).

### Prerendered file layout (`htmlFiles`)

```ts
const pages = createPages({ pages: import.meta.glob('./pages/**/*.tsx', { eager: true }), trailingSlash: 'never', htmlFiles: 'file' }); // default 'directory'
```

- `'directory'` (default) writes `/about` to `about/index.html`. `'file'` writes it to `about.html`; `/` stays
  `index.html`, and paths with an extension and `404.html` are unchanged.
- `'file'` needs `trailingSlash: 'never'`: `createPages` throws at startup with `'always'`, whose canonical URL
  `/about/` needs `about/index.html`.
- `withStatic` serves either layout for `/about`, so the choice does not change the Node server. Two pages that would
  write the same file (`/` and `/index` in the `'file'` layout) fail the build with the two paths named, instead of one
  overwriting the other.

## Locales (`i18n`)

```ts
import { createPages, localePath } from '@tupik/pages';
import type { I18nOptions } from '@tupik/pages';

export const i18n: I18nOptions = { locales: ['en', 'pt'], defaultLocale: 'en' };

createPages({ pages: import.meta.glob('./pages/**/*.tsx', { eager: true }), i18n });
// pages/about.tsx      → /about (en) and /pt/about (pt)
// pages/blog/[slug].tsx → /blog/:slug and /pt/blog/:slug
```

Every page file is served once per locale: the default locale at its own path and the others under their code.
`prefixDefault: true` prefixes the default too (`/en/about`), and `/` then redirects (308) to it. The page files stay
where they are: a file inside a folder named as a locale (`pages/pt/about.tsx`) or with a `[locale]` parameter
throws at startup. Without `i18n` nothing changes.

The locale reaches the code in three places:

```tsx
export default definePage({
  access: 'public',
  props: s.object({ text: s.string() }),
  load: (ctx) => ({ text: TEXT[ctx.params.locale as 'en' | 'pt'] }), // loaders and actions: a route parameter
  component: ({ text, locale }) => <h1 lang={locale}>{text}</h1>, // components: the `locale` prop
});
// layouts: defineLayout(({ children, page }) => <a href={localePath(page.path, 'pt', i18n)}>Português</a>)
```

- `<html lang>` is the locale; a page `htmlAttrs.lang` still wins.
- `localePath(path, locale, i18n)` gives the address of a path in a locale: `localePath('/about', 'pt', i18n)` is
  `/pt/about`, and a path that already has a locale has it replaced, so `localePath(page.path, other, i18n)` is the
  link of a language switcher. The query and the fragment are kept.
- A page **without parameters** links its other locales in the head: one `<link rel="alternate" hreflang>` per
  locale and `x-default` for the default one. The links are absolute with `i18n.origin` (or `sitemap.origin`) and
  paths otherwise. A page with parameters gets none, because a slug may not exist in every locale: declare its
  `alternates` in the page `head`, with `localePath`. A page or layout head that declares `alternates` replaces the
  automatic ones.
- `prerender: true` writes every locale. A `prerender` function is called per locale and each parameter set is
  rendered in all of them; a set with `locale` (`{ locale: 'pt', slug: 'ola' }`) is rendered only there.
- `_404` renders in the locale its address starts with, and in the default locale otherwise. The static build
  writes one `404.html`, in the default locale.
- Content collections do not know about locales: keep one collection per locale, or a `lang` field in the
  frontmatter, and pick the entries in the loader with `ctx.params.locale`.
- Not included: locale detection from `Accept-Language`, a redirect from `/en/about` to `/about` when the default is
  not prefixed (it answers 404), translated URL segments and per-locale domains.

## Redirects and sitemap

```ts
const pages = createPages({
  pages: import.meta.glob('./pages/**/*.tsx', { eager: true }),
  redirects: { '/old': '/new', '/docs': 'https://tupik.org/guides' },
  sitemap: {
    origin: 'https://tupik.org',
    lastmod: (path) => posts.get(path.replace('/posts/', ''))?.data.date, // optional
    exclude: (path) => path.startsWith('/drafts/'), // optional
  },
});
```

- Each redirect answers **GET** and **HEAD** with a **308** and a `Location` header.
- The static build writes `_redirects` in `dist/client`, one `origin destination 308` line per redirect; Cloudflare
  Pages and Netlify read it before the app.
- `sitemap.xml` lists every prerendered page as an absolute URL, in a stable order. Files with an extension and
  `404.html` are left out.
- `sitemap.exclude(path)` returns true to leave a path out. `sitemap.lastmod(path)` returns a W3C date
  (`2026-01-31` or `2026-01-31T12:00:00Z`) written as `<lastmod>`, or `undefined` for none; another value fails the
  build with the path. Without them the file is the same as before.
- Origins and destinations are validated: a path starts with `/`, a destination may also be an absolute `https://`
  URL, and nothing may contain spaces. `sitemap.origin` is an `https://` origin without a trailing slash or path.

### `robots.txt` (`robots`)

```ts
import { AI_CRAWLERS, createPages } from '@tupik/pages';

const pages = createPages({
  pages: import.meta.glob('./pages/**/*.tsx', { eager: true }),
  sitemap: { origin: 'https://tupik.org' },
  robots: {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/admin/', '/*.pdf$'] },
      { userAgent: AI_CRAWLERS.training, disallow: '/' }, // optional
    ],
  },
});
```

The static build writes `robots.txt` in `dist/client`: one group per rule, in order, then
`Sitemap: https://tupik.org/sitemap.xml`. Off by default; `robots: {}` allows every crawler.

- `userAgent` is one crawler token, a list of them, or `*`. `allow` and `disallow` take a path or a list, each
  starting with `/`; `*` and a final `$` are the wildcards of the format. A rule needs at least one path. Other fields,
  such as a `crawlDelay` in plain JavaScript, are ignored: they write no line and give no error.
- A crawler obeys only the group that names it. A rule for one crawler does not add to the `*` rule: repeat in it the
  paths that crawler must also stay out of. The same crawler in two rules is refused.
- The `Sitemap` line uses `robots.origin`, checked as `sitemap.origin` is and defaulting to it. Without an origin, or with
  `sitemap: false`, there is no line. With `robots.origin` and no `sitemap` option, the file it points at is yours to write.
- `AI_CRAWLERS.training` and `AI_CRAWLERS.search` are lists of known tokens: crawlers that collect pages to train models,
  and those that index them for answers with links. No rule uses them unless you write it. To allow only some, filter the
  list. The lists are what the installed version knows; a new version may add tokens.
- An invalid token, path or origin throws at startup, and so does `rules` that is not a list: `rules: null` is an error,
  not the default. The file replaces a `robots.txt` copied from `public/`, and a `staticPaths` entry for `/robots.txt`
  fails the build. Only the static build writes it: an app that prerenders nothing can answer the route with
  `robotsFile(origin, options).body`.
- Crawlers read `robots.txt` at the root of the host only, so a site served under a `base` needs it on the host root.
  The file is a request, not an access rule: what must stay private needs `access`.

## Third-party scripts with consent (`consentScript`, `consentGate`)

Analytics, chat and video tags can store cookies and track the visitor, and privacy rules ask for consent before they
run. `consentScript` writes such a tag inert, and `consentGate` loads it only after the visitor grants its category.

```ts
import { consentGate, consentScript, createPages, defaultDocument } from '@tupik/pages';

const thirdParty =
  consentScript({ src: 'https://stats.example.com/tag.js', category: 'analytics', async: true }) +
  consentScript({ src: 'https://chat.example.com/widget.js', category: 'support' }) +
  consentGate();

const pages = createPages({
  pages: import.meta.glob('./pages/**/*.tsx', { eager: true }),
  document: (parts) => defaultDocument({ ...parts, head: parts.head + thirdParty }),
});
```

- `consentScript({ src, category, async?, defer?, integrity?, crossOrigin?, referrerPolicy? })` returns a
  `<script type="text/plain" data-consent="…">` tag, which the browser neither fetches nor runs. Every value is
  escaped. An empty `src` or `category`, or an option of the wrong type, throws a `TypeError`. The position is yours: the head, as above, or the end of
  `parts.body`.
- `consentGate()` returns one inline script. Put it once in each page, preferably after the tags; tags further down
  are read when the document is parsed.
- **Nothing loads by default.** The gate reads the `localStorage` key `tupik-consent`: `all`, `none`, or a JSON object
  such as `{"analytics":true}`. With no choice, an invalid one (one value that is not a boolean is enough) or a
  blocked storage, no tag runs. A category that is not in the object is not granted.
- A granted tag is replaced by a real `<script>` with the same attributes and `data-consent-loaded`, once. Scripts
  loaded together run in document order, except those with `async`. They never block the parser, so `defer` changes
  nothing and a script that calls `document.write` does not work this way.

### A banner

The gate has no interface. This one uses the modal of `@tupik/ui`, where `data-open` opens the dialog and
`data-close="value"` closes it with that `returnValue`:

```html
<button type="button" class="btn" data-open="consent">Cookie settings</button>

<dialog class="modal" id="consent" aria-labelledby="consent-title">
  <div class="modal-header"><h2 class="modal-title" id="consent-title">Cookies</h2></div>
  <div class="modal-body"><p>May we load the analytics and chat scripts of other companies?</p></div>
  <div class="modal-footer">
    <button type="button" class="btn" data-close="none">Reject</button>
    <button type="button" class="btn" data-close="all">Accept</button>
  </div>
</dialog>
```

```ts
// src/client.ts
import { readConsent, writeConsent } from '@tupik/pages/client';

const dialog = document.querySelector<HTMLDialogElement>('#consent');
dialog?.addEventListener('close', () => {
  const choice = dialog.returnValue;
  dialog.returnValue = '';
  if (choice !== 'all' && choice !== 'none') return; // Esc or the backdrop: still no choice, nothing loads
  writeConsent(choice);
  document.dispatchEvent(new CustomEvent('tk:consent', { detail: { categories: 'all', granted: choice === 'all' } }));
  if (choice === 'none' && document.querySelector('script[data-consent-loaded]')) location.reload(); // stops what already ran
});
if (dialog && readConsent() === null) dialog.showModal();
```

- The client entry is linked only from pages with an island. For a banner on every page, add it to the
  scripts that always load: `assets: { ...assets, always: [...(assets.always ?? []), ...(assets.scripts ?? [])] }`.
- `writeConsent(choice)` stores `'all'`, `'none'` or an object with a boolean per category, and throws a `TypeError`
  for anything else. It also throws when the browser blocks the storage, so a refusal is never lost in silence.
  `readConsent()` returns the choice, or `null` in every case where the gate would load nothing for lack of a valid
  one. Both are also exported by `@tupik/pages`.
- `tk:consent` is dispatched on `document` with `detail: { categories: string[] | 'all', granted: boolean }`. Store
  the choice first: the event loads the tags of the current page and stores nothing.

### Limits

- **Revoking does not unload.** An event with `granted: false` loads nothing more, but a script that already ran keeps
  running, and its cookies stay. For a strict revocation store the new choice and reload the page, as the banner does;
  deleting the cookies is up to the site.
- **Without JavaScript nothing runs**: neither the tags nor the gate. A tracking `<img>` or `<iframe>` in a
  `<noscript>` is outside the gate, so do not add one.
- **Content-Security-Policy.** The gate is inline, so a policy without `'unsafe-inline'` needs its hash, or a nonce
  your `document` writes. The text is the same on every call of one version; compute the hash at build time, because
  an update may change it:

  ```ts
  import { createHash } from 'node:crypto';

  const code = consentGate().slice('<script>'.length, -'</script>'.length);
  const source = `'sha256-${createHash('sha256').update(code).digest('base64')}'`; // goes in script-src
  ```

  `script-src` must also allow the origins of the third-party scripts.
- Tags added to the page later are not watched: they load on the next `tk:consent` that grants their category.
- Only tags with a `src` are loaded; an inert inline script stays inert.
- The gate controls only the tags written with it. It does not block a script, an embed or a cookie that reaches the
  page in another way, and it is not by itself compliance with any law.

## Security headers

```ts
import { createPages, INLINE_STYLE_HASHES } from '@tupik/pages';

const pages = createPages({
  pages: import.meta.glob('./pages/**/*.tsx', { eager: true }),
  headers: {
    'Content-Security-Policy': `default-src 'self'; style-src 'self' ${INLINE_STYLE_HASHES.island}`,
    'X-Content-Type-Options': 'nosniff',
  },
});
```

One option covers both sides, from the same list:

- **The app** adds the headers to every response it renders: pages, `_404`, `_500`, form posts and their redirects,
  the `redirects` answers, and the speculation rules file. A header a page or action sets itself (a loader that
  returns a `Response` with its own `Content-Security-Policy`) is kept.
- **The static build** writes `_headers` in `dist/client`: one `/*` block with the same headers. Cloudflare Pages,
  Workers Assets and Netlify read it for the prerendered HTML and for the other static files.

`_headers` only reaches the files the host serves itself; it does not touch what the app renders dynamically. The app
headers cover that part, so one option keeps the two in step. Like `_redirects`, the file is written by the static
build, which runs when `prerender` is on (the default for `node`).

On Node, `withStatic` is the host for the files, and it uses the same list. Without a `headers` option it reads the
`_headers` file the build wrote in `dir` and sends its header blocks with every file it answers (HTML, assets, the
speculation rules). With `withStatic(app, { dir, headers })` it uses that object instead, validated the same way; `{}`
sends none. The app's own responses are never changed by `withStatic`.

Limits: the package makes no per-page nonces or hashes. Its own output runs under `script-src 'self'`, except the
inline speculation rules (see `prefetchRules: 'header'`) and `consentGate()`, which is inline and needs its hash or a
nonce (see [Limits](#limits) of the consent scripts). A head script you write inline (`head.scripts`) needs a
hash or `'unsafe-inline'` in the policy yourself.

The default document also writes two inline `<style>` blocks: `tupik-island{display:contents}` on every page, and
`@view-transition{navigation:auto}` when `viewTransitions` is on. `INLINE_STYLE_HASHES.island` and
`INLINE_STYLE_HASHES.viewTransition` are their SHA-256 source expressions (`INLINE_STYLE_CSS` holds the exact CSS);
put the ones your site uses in `style-src` (or `style-src-elem`). When the default document is used, `createPages`
refuses a `headers` Content-Security-Policy whose `style-src-elem`, `style-src` or `default-src` blocks them, and the
error names the missing hash or hashes. With a custom `document` the shell is yours and nothing is checked.

Names must be HTTP tokens (`Content-Security-Policy`, not `Content Security Policy`), and values may not contain line
breaks or control characters: `createPages` throws a clear error for either, so a value cannot inject a header.

## Dev panel

With `dev: true` (or `overlay: true`), each page ends with a small panel: the access rule, who may post its form,
the props it received with their data class (`pii`, `health`, …) and the top-level fields the cut removed.

## Content collections (`@tupik/pages/content`)

```ts
export const posts = defineCollection({
  schema: s.object({ title: s.string(), date: s.string(), reviewer: s.string().secret() }),
  files: import.meta.glob('./posts/*.md', { eager: true, query: '?raw', import: 'default' }),
});
posts.all(); // [{ slug, data, body, html, toc }], newest first by date, else by slug; posts.get('hello')
```

Frontmatter is YAML 1.2 (the core schema): nested maps and lists of objects reach `schema` as written, while `yes`,
`no` and dates such as `2026-12-09` stay strings. Explicit tags, non-string keys, `.inf`/`.nan` and more than 20
aliases (`*name`) are refused. It is validated and cut to `schema` like page props (`secret` never leaves); every file
is parsed once at startup and a bad one fails with its name. `body` is the Markdown as written, without the frontmatter and with line endings as `\n`, for a
`.md` copy of the page or an `llms-full.txt`; it is raw text, so escape it before putting it in HTML. `draft: true` entries are skipped unless `drafts: true`.
`render` replaces the small built-in Markdown renderer. A frontmatter field the schema does not declare is cut silently with `unknownFields: 'strip'`, and
`unknownFields: 'error'` throws at startup instead, naming the file and the field. The default is `'error'` when the
collection has `dev: true` (for example `dev: import.meta.env.DEV`) and `'strip'` otherwise, so a production build never
breaks on a field it accepted before.

`files` takes the glob result as it is: its values are typed `unknown`, and one that is not a string (a glob without
`query: '?raw'`, or without `eager: true`) throws at startup with the file and the type received. The slug is the
file name by default, so `guide/intro.md` and `api/intro.md` collide and throw. For content in subfolders, take the
slug from the path:

```ts
const docs = defineCollection({
  schema,
  files: import.meta.glob('./content/docs/**/*.md', { eager: true, query: '?raw', import: 'default' }),
  slug: 'path', // 'basename' (default) | 'path' | (file, data) => string
  base: './content/docs', // removed before the slug is taken; only with 'path'
});
docs.get('guide/intro'); // ./content/docs/guide/intro.md
```

A `'path'` slug has no extension, uses `/`, and never starts with `/` or holds `./` or `../`; a file outside `base`
throws. A function gets the key and the frontmatter as parsed, before the schema, and returns the slug (for example
`(file, data) => data.lang + '/' + data.id`). Two files with the same slug are always an error.

### llms files (`llms`)

Two options together make the build write plain-text copies of a collection: `llms` on the collection records each
entry (drafts left out), and `llms` on the plugin writes the files to `dist/client` after the prerender. Either one
alone writes nothing.

```ts
export const docs = defineCollection({ schema, files, slug: 'path', base: './content/docs', llms: true });
export const posts = defineCollection({ schema: postSchema, files: postFiles, llms: { base: 'blog' } });
// vite.config.ts
tupikPages({ llms: true });
```

- `llms.txt`: one line per entry, sorted by link: `- <title or slug> <link>`, then ` — <description>` when there is one.
- `llms-full.txt`: per entry, in the same order, the title (or slug), the link, the description when there is one,
  a blank line and the Markdown body; a `---` line between entries.
- `llms/<base>/<slug>.md` per entry: `# <title or slug>`, `> <link>`, the description when there is one, and the
  body. A collection without a base writes `llms/<slug>.md`.
- Title and description are `data.title` and `data.description` when they are strings, read after the schema cut.
- The link is a best guess, `/<base>/<slug>`, and nothing checks that a page answers there. The base is the last
  segment of the collection's `base` (`docs` above), or `llms: { base }` when the collection is served under
  another prefix.
- A slug or base with a `..` segment, a leading slash or a backslash fails the build naming it, as do two entries
  with the same link and a page or `staticPaths` file that already writes one of these files.

### Asynchronous render (`defineCollectionAsync`)

`defineCollection` is synchronous, so its `render` must return at once. A renderer that loads grammars or themes
before it can answer (Shiki, a unified pipeline with async plugins) goes through `defineCollectionAsync`: the same
options, with a `render` that may return a promise, and a promise of the same collection.

```ts
import { defineCollectionAsync } from '@tupik/pages/content';
import { codeToHtml } from 'shiki';

export const posts = await defineCollectionAsync({
  schema,
  files: import.meta.glob('./posts/*.md', { eager: true, query: '?raw', import: 'default' }),
  render: async (body) => myMarkdown(body, { highlight: (code, lang) => codeToHtml(code, { lang, theme: 'nord' }) }),
});
posts.all(); // the same Collection: every entry already has its html and toc
```

- Await it once, where the collection is declared (top-level `await`, which Vite, Node and Workers modules take).
  Pages, loaders, `prerender` functions and the static build then read finished entries: nothing downstream becomes
  asynchronous, and `entry.html` is a string in the fetch handler and in the prerender alike.
- Entries render one at a time, in the order of `files`. A render that throws or rejects fails with the file name,
  and a result that is not a string or `{ html, toc }` is refused the same way.
- A schema that validates asynchronously is accepted here (`defineCollection` refuses it).
- Without `render` the result is the same as `defineCollection`, entry for entry; `defineCollection` itself did not
  change. On Workers the work runs at module start, inside the startup limit: prefer prerendering content pages.

### MDX (compiled by your build)

`@tupik/pages` has no MDX compiler, and it does not need one: `files` also takes a component module,
`{ default: Component, frontmatter? }`, which is what an MDX plugin emits. The compiler is a dependency of your site.

```sh
npm install --save-dev @mdx-js/rollup
```

```ts
// vite.config.ts
import mdx from '@mdx-js/rollup';

export default defineConfig({
  // `jsxImportSource: 'preact'` makes the compiled file call Preact. `mdExtensions: []` keeps the plugin away from
  // `.md`: by default it compiles those too, and a `?raw` import would then return a component, not the text.
  plugins: [mdx({ jsxImportSource: 'preact', mdExtensions: [] }), tupikPages()],
});
```

```ts
export const docs = defineCollection({
  schema,
  files: {
    ...import.meta.glob('./docs/*.md', { eager: true, query: '?raw', import: 'default' }),
    ...import.meta.glob('./docs/*.mdx', { eager: true }), // whole modules: no `query`, no `import`
  },
});
```

```mdx
export const frontmatter = { title: 'MDX content', date: '2026-12-13' };

# {props.data.title}

<Counter start={3} />
```

- The `frontmatter` export is validated and cut by `schema` like YAML frontmatter (`draft`, `unknownFields` and
  `secret` included). MDX reads a `---` block only with `remark-frontmatter` and `remark-mdx-frontmatter`; the plain
  `export const frontmatter` needs no plugin.
- The entry has `Content`, a component that renders the file with `data` and `slug` as props, plus the props you
  pass (`<Content components={{ h2: Heading }} />`). Only component entries have it.
- Such an entry has no Markdown source: `html` and `body` are `''` and `toc` is `[]`. `render` and `markdown` never
  run for it, and nothing sanitizes it: MDX is code, so compile only files you trust.
- A component is not JSON, so it cannot go through page `props`. Send the slug in the props and read
  `docs.get(slug)?.Content` inside the page component. Islands used in the file hydrate as anywhere else.
- The detection is a function as the default export; any other object in `files` is still refused.

The `docs` theme of `create-tupik` has a working page (`src/content/docs/mdx-content.mdx`).

### Data collections and references (`defineData`, `checkReferences`)

`defineData` is `defineCollection` without the Markdown: one JSON or YAML file per entry, for authors, tags,
navigation or anything else that is not a document. Each entry is `{ slug, data }`.

```ts
import { checkReferences, defineCollection, defineData } from '@tupik/pages/content';

export const authors = defineData({
  schema: s.object({ name: s.string(), url: s.string().optional() }), // optional: any Standard Schema
  files: import.meta.glob('./data/authors/*.json', { eager: true, import: 'default' }),
});
authors.all(); // [{ slug, data }], sorted by slug; authors.get('ana')

checkReferences({
  name: 'posts',
  collection: posts,
  references: { author: { name: 'authors', to: authors }, 'meta.reviewers': { name: 'authors', to: authors } },
});
// content: posts "hello": field "author" references "carl", which is not an entry of authors
```

- A value of `files` is the parsed content of the file, an object or an array, which is what the glob gives for
  `.json` with `import: 'default'`. The raw text of a `.json`, `.yaml` or `.yml` file (`query: '?raw'`) is parsed
  here, YAML under the frontmatter rules (YAML 1.2 core, no tags, no duplicate keys). Anything else throws at startup
  with the file and the type received. Vite does not parse YAML itself, so load `.yaml` with `query: '?raw'`.
- `defineData` infers no schema of its own. `schema` takes any Standard Schema and `data` is what it returns;
  without it `data` is `unknown`, as loaded. The data is not cut to the schema as frontmatter is: the schema library decides what happens
  to undeclared fields, and page props are still cut before they render.
- `slug` and `base` work as in `defineCollection`; the extension dropped is `.json`, `.yaml` or `.yml`.
- `checkReferences` takes a field (a key or a dotted path) to the collection its value must name. The value is a slug
  or a list of slugs; an absent field is skipped, so the schema says whether it is required. It works on any
  collection, Markdown or data, and a collection may reference itself. Every broken reference is listed in one
  error. Call it once, next to the collections, so a typo fails the build. A reference to a draft that the
  collection left out is broken.

The built-in renderer covers CommonMark and the GFM extensions: `#` and underlined (`===`, `---`) headings, paragraphs
with hard breaks, emphasis, `~~strikethrough~~`, inline, fenced (backticks or tildes) and indented code, links, images,
reference links (`[text][label]` plus `[label]: url`), `<https://...>` and bare URLs, backslash escapes, entities
(`&copy;`, `&#169;`), thematic breaks, blockquotes, nested and loose lists, task lists (`- [x] done`), footnotes (`[^1]`
plus `[^1]: text`) and GFM tables (`| a | b |` plus a `| --- | :---: |` row, with per-column alignment and inline markup
in cells; a `|` inside a cell is written `\|`). HTML comments are dropped. Its output is checked against micromark, the
CommonMark reference behind remark. Choices that differ on purpose: bullets `-`, `*` and `+` (and `1.` / `1)`) stay in
one list, and named entities cover the ones documents use (Latin accents, quotes, dashes, arrows, symbols); a rare
name stays as written.

It needs no other package and is safe on user input:

- Raw HTML is escaped unless `html` allows the element: `html: ['details', 'summary', 'kbd']`. An allowed tag is rebuilt
  with safe attributes only (`class`, `title`, `lang`, `dir`, and `open` on `details`), every element left open is
  closed and a stray closing tag is dropped. Elements that run code or load content (`script`, `iframe`, `style`, `img`,
  `a`, forms, `svg`...) cannot be allowed: the option throws.
- Link and image URLs accept only `http(s):`, `mailto:`, `#` and relative paths, checked after escapes are undone;
  anything else renders as text.
- Blockquotes and lists nest at most 32 levels, and every scan runs in linear time.

A fenced block ` ```rust title="src/main.rs" ` keeps its language and title on `<pre data-language data-title>`, so a
stylesheet can show the file name.

### Syntax highlighting (`@tupik/pages/highlight`)

`highlight: true` colors fenced code with no dependency and no grammar files: a small lexer per language wraps
keywords, strings, numbers, comments, types, function names, constants, macros and attributes in
`<span class="tok-*">`, and `<pre>` gets `data-language`. It knows Rust, TypeScript and JavaScript, Bash, TOML, YAML,
JSON, HTML, CSS, Python, Go and SQL (with aliases such as `rs`, `js`, `sh`, `yml`, `py`); any other language is left
as plain escaped code. It runs once at build or startup, scans in linear time, and never changes the code: without the
spans the output is the escaped source.

```ts
import { renderMarkdown } from '@tupik/pages/content';
import { highlight } from '@tupik/pages/highlight';

renderMarkdown(post, { highlight: true });
highlight('let x = 1;', 'rust'); // <span class="tok-keyword">let</span> x = <span class="tok-number">1</span>;
```

`@tupik/ui` colors the `tok-*` classes with contrast in both themes; without it, style `.tok-keyword`, `.tok-string`,
`.tok-number`, `.tok-comment`, `.tok-type`, `.tok-function`, `.tok-constant`, `.tok-macro` and `.tok-attribute`. It is
a lexer, not an editor grammar: rare constructs may get no color. For exact grammars, a custom `render` can still run
Shiki.

Entries always carry `toc`, and headings get unique ASCII ids (accents removed, `-2`, `-3` after a repeat). With
`slugs: 'github'` they get the ids GitHub, Astro and rehype-slug give (`introdução`, `introdução-1`), so links to a
section of a page moved from those keep working:

```ts
import { renderMarkdown, renderMarkdownWithToc } from '@tupik/pages/content';

renderMarkdown('# Hello', { headingIds: true }); // <h1 id="hello">Hello</h1>
const { html, toc } = renderMarkdownWithToc('# Hello\n\n## Install');
toc; // [{ depth: 1, id: 'hello', text: 'Hello' }, { depth: 2, id: 'install', text: 'Install' }]
renderMarkdown(lesson, { html: ['details', 'summary'], slugs: 'github' });
```

Pass the same options as `markdown` to `defineCollection` (`markdown: { html: ['details', 'summary'], slugs: 'github' }`). A custom `render` owns the HTML:
it returns a string (its `toc` stays empty) or `{ html, toc }` with the headings it found, as in the next section. `![A cat](/cat.png "Um gato")` becomes an image with `loading="lazy"`, `decoding="async"` and an
optional `title`.

`smartypants` and `transformInline` cover the two jobs that used to force a remark pipeline. `smartypants: true`
educates quotes, dashes and ellipses in prose (`{ dashes: false }` keeps `--`/`---` as written); code spans, URLs,
link destinations and footnote labels are never touched (the text right after a code span is still educated).
`transformInline` rewrites each inline source after code
spans are extracted and before links are parsed, so a term can be linkified by returning Markdown:

```ts
import { renderMarkdown } from '@tupik/pages/content';

const html = renderMarkdown(body, {
  smartypants: { dashes: false },
  transformInline: (source) => source.replace(/\bTupik\b/g, '[Tupik](/framework/)'),
});
```

The source carries private-use placeholders for code spans and escaped punctuation — leave them untouched; the
returned source is parsed under the same safety rules.

The transform also gets a second argument: `path` and `slug` of the document (the `path`/`slug` options, or the
file's key in `files` and its slug inside `defineCollection`), `heading` (true for a heading's text) and `seen`, a
`Set` that lives for one document, for linking only the first mention. Calls run in document order. Existing
links and inline HTML are still in the source, so skip them if they must stay as written, or let `mapText` do it
(below):

```ts
import { defineCollection } from '@tupik/pages/content';

const events = defineCollection({
  schema,
  files: import.meta.glob('./content/events/*.md', { query: '?raw', import: 'default', eager: true }),
  markdown: {
    transformInline: (source, { path, slug, heading, seen }) => {
      if (heading || slug === 'router' || seen.has('router')) return source; // path: './content/events/x.md'
      return source.replace(/\brouter\b/, (term) => (seen.add('router'), `[${term}](/terms/router)`));
    },
  },
});
```

`mapText(source, fn)` applies `fn` only to the text outside links and images (`[text](url)`, `[text][label]` and
any other bracketed label), footnote references, autolinks and bare URLs, HTML tags, code spans and the private-use
placeholders, and returns the source with everything else byte-identical. `fn` returns text, not HTML: the result
goes back into the Markdown source and is parsed and escaped like the rest, so it may add Markdown such as a link.
Emphasis markers (`**`, `*`, `_`, `~~`) are part of the text `fn` receives and must be returned; when a link sits
inside `**bold**`, the two sides arrive in separate calls. The text between an opening and a closing HTML tag is
handed to `fn` like any other.

`transformCodeSpan` reaches the code spans themselves, which `transformInline` cannot: it is called once per
inline code span with the code as written (backticks removed, nothing escaped yet) and the same second argument,
and the string it returns replaces the whole `<code>…</code>` verbatim. That HTML is trusted, like a custom
`render`, so escape the code text yourself when you write it; `undefined` keeps the default span, and fenced or
indented code blocks never reach it. When a collection's options depend on the entry, `markdown` can be a
function of `{ slug, data, path }` instead of an options object, resolved once per entry:

```ts
const lessons = defineCollection({
  schema,
  files: import.meta.glob('./content/lessons/*.md', { query: '?raw', import: 'default', eager: true }),
  markdown: ({ data }) => ({
    transformCodeSpan: (code) => {
      const som = data.pronunciation[code];
      return som === undefined ? undefined : `<span class="word"><code>${code}</code><span class="sound">${som}</span></span>`;
    },
  }),
});
```

`linkAttributes` adds attributes to the links written as `[text](url)` or `[text][label]`. It gets
`{ href, title?, external }` (`external` is true for an absolute `http(s)` URL) and the same second argument as
`transformInline`, and returns any of `class`, `target: '_blank'`, `rel` and `hreflang`, or `undefined`. The list is
closed, every value is escaped, and `rel` always carries `noopener` when `target` is written. Autolinks, bare URLs,
images and footnote links never reach it.

```ts
import { mapText, renderMarkdown } from '@tupik/pages/content';

const glossary = new Map([['router', '/terms/router'], ['island', '/terms/island']]);
const terms = new RegExp(`\\b(${[...glossary.keys()].join('|')})\\b`, 'g');

const html = renderMarkdown(body, {
  transformInline: (source, { heading }) =>
    heading ? source : mapText(source, (text) => text.replace(terms, (term) => `[${term}](${glossary.get(term)})`)),
  linkAttributes: ({ href, external }) =>
    external ? { target: '_blank', rel: 'noreferrer' } : href.startsWith('/terms/') ? { class: 'term' } : undefined,
});
```

`image` adds attributes to the images written as `![alt](url)` or `![alt][label]`, so a Markdown image can carry
its intrinsic size and not shift the page while it loads. It gets `{ src, alt, title? }` and the same second argument
as `transformInline`, and returns any of `width`, `height`, `srcset`, `sizes`, `class` and `loading: 'eager'`, or
`undefined`. The list is closed and every value is escaped: `width` and `height` are written only as positive whole
numbers, and a `srcset` with a candidate URL that `src` would refuse (`javascript:`, `data:`, `//host`) is dropped
whole. The renderer reads no file: the sizes come from a table you build, by hand or with
[`@tupik/pages/images`](#local-image-sizes-tupikpagesimages).

```ts
const sizes: Record<string, { width: number; height: number }> = { '/img/hero.png': { width: 1280, height: 720 } };

const html = renderMarkdown(body, { image: ({ src }) => sizes[src] });
// <img src="/img/hero.png" alt="..." width="1280" height="720" loading="lazy" decoding="async">
```

Emphasis pairs across the lines of one paragraph and around links (`**see [the docs](/docs) here**`), as in
CommonMark; a `*`, `_` or `~~` next to a space on its inner side is text, so `2 * 3` never opens emphasis. An allowed
HTML tag (the `html` option) still ends an emphasis run: `**a <kbd>b</kbd> c**` stays as written.

## Feeds (`@tupik/pages/feed`)

`rssFeed` returns an RSS 2.0 document as a string. Every text and URL is escaped for XML. Items keep the order given.

```ts
import { rssFeed, RSS_CONTENT_TYPE } from '@tupik/pages/feed';

const feeds = createModule().get('/rss.xml', {
  access: 'public',
  handler: () =>
    new Response(
      rssFeed({
        title: 'Tupik blog',
        link: 'https://tupik.org/',
        description: 'Notes on the framework.',
        language: 'en', // optional
        items: posts.all().map((post) => ({
          title: post.data.title,
          link: `https://tupik.org/posts/${post.slug}`,
          description: post.data.description, // optional, plain text
          date: post.data.date, // optional: '2026-01-31' (midnight UTC), an ISO date and time, or a Date
        })),
      }),
      { headers: { 'Content-Type': RSS_CONTENT_TYPE } },
    ),
});
```

Links must be absolute `http(s)` URLs, because a feed is read outside the site; a relative link or a date that cannot
be read throws with the item's title. `guid` defaults to the link; pass your own for an id that is not a URL. List
`/rss.xml` in `staticPaths` to write the file in a static build.

## Your own Markdown pipeline (remark, rehype)

`render` takes a Markdown body and returns the HTML. It must be synchronous: `defineCollection` calls it while the module
loads, and an async function cannot be awaited there, so use `processSync`. With a custom `render` the HTML is your
responsibility: the built-in renderer escapes all raw HTML, but yours must sanitize it (for example with
`rehype-sanitize`) when the content is not written only by you. Keep the heading ids your sanitizer schema needs.

The second argument is `{ slug, data }`: the entry's slug and its validated `data`, typed from `schema`, with defaults
applied and `secret` fields absent. A plugin can take its options from the frontmatter:

```ts
import { defineCollection } from '@tupik/pages/content';
import type { MarkdownHeading } from '@tupik/pages/content';
import type { Root } from 'hast';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import rehypeSanitize from 'rehype-sanitize';
import rehypeSlug from 'rehype-slug';
import rehypeStringify from 'rehype-stringify';
import { toString } from 'hast-util-to-string';
import { visit } from 'unist-util-visit';

// A small plugin that collects the headings after rehype-slug has given them ids.
const collectToc = (toc: MarkdownHeading[]) => () => (tree: Root) => {
  visit(tree, 'element', (node) => {
    if (/^h[1-6]$/.test(node.tagName) && typeof node.properties.id === 'string') {
      toc.push({ depth: Number(node.tagName[1]), id: node.properties.id, text: toString(node) });
    }
  });
};

export const posts = defineCollection({
  schema,
  files,
  render: (body) => {
    const toc: MarkdownHeading[] = [];
    const html = unified()
      .use(remarkParse)
      .use(remarkRehype)
      .use(rehypeSlug)
      .use(collectToc(toc))
      .use(rehypeSanitize)
      .use(rehypeStringify)
      .processSync(body);
    return { html: String(html), toc };
  },
});
```

```ts
import { defineCollection } from '@tupik/pages/content';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import rehypeSanitize from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import { remarkPronunciation } from './remark-pronunciation.js'; // your plugin, takes { words: Record<string, string> }

export const lessons = defineCollection({
  schema, // pronuncia: s.record(s.string()) among its fields
  files,
  render: (body, { data }) => ({
    html: String(
      unified()
        .use(remarkParse)
        .use(remarkPronunciation, { words: data.pronuncia })
        .use(remarkRehype)
        .use(rehypeSanitize)
        .use(rehypeStringify)
        .processSync(body),
    ),
  }),
});
```

The plugins are your dependencies, not `@tupik/pages`'s. A string return works the same with `toc` left empty.

## Images (`@tupik/pages/image`)

```tsx
<Image src="/hero.jpg" alt="…" width={1200} height={600} widths={[480, 800, 1200]} loader={cloudflareImages()} priority />
```

`width` and `height` are required (no layout shift); lazy unless `priority`; `widths` + `loader` (`cloudflareImages`,
`queryLoader` or your own) write a `srcset`. `srcset` takes a ready one instead (not together with `widths`), written as
it is after each candidate URL passes the same check as `src`. `sizes` is written only with a `srcset`.

### Local image sizes (`@tupik/pages/images`)

`Image` and the Markdown `image` option need the size of each image, and neither reads a file. This entry does, at
build time, with [`sharp`](https://sharp.pixelplumbing.com): the intrinsic `width` and `height` of every image in a
folder and, when asked, narrower copies with their `srcset`. `sharp` is an **optional peer**: nothing else in
`@tupik/pages` needs it, and without it this entry throws with the command that installs it.

```sh
npm install --save-dev sharp
```

```ts
// vite.config.ts
import { tupikImages } from '@tupik/pages/images';

export default defineConfig({
  plugins: [tupikPages(), tupikImages({ widths: [480, 960] })], // scans the Vite `public` folder
});
```

```ts
import images from 'virtual:tupik-pages/images'; // { '/img/hero.png': { width, height, srcset? }, ... }

export const posts = defineCollection({ schema, files, markdown: { image: ({ src }) => images[src] } });
// <img src="/img/hero.png" alt="..." width="1200" height="600" srcset="/_tupik-images/img/hero-480w.png 480w, ..." ...>
```

In a component, `fromManifest(images)` from `@tupik/pages/image` returns a lookup that gives `src`, `width`, `height`
and the manifest's `srcset` of one image, to spread into `Image`:

```tsx
import images from 'virtual:tupik-pages/images';
import { fromManifest, Image } from '@tupik/pages/image';

const image = fromManifest(images);

<Image {...image('/img/hero.png')} alt="…" sizes="(min-width: 960px) 960px, 100vw" priority />;
// <img src="/img/hero.png" alt="…" width="1200" height="600" srcset="/_tupik-images/img/hero-480w.png 480w, …" sizes="…" ...>
```

A key the manifest does not have throws when it is looked up, naming the key and a few keys it does have. An entry
without copies gives no `srcset`, so the `<img>` has none and no `sizes`.

- It is build-only. `sharp` runs in the Vite process (build and dev server); the app imports plain JSON, so the
  server bundle and a Worker never load it. Types for the virtual module come with `@tupik/pages/virtual`.
- The keys are the URLs of the files (`public/img/hero.png` is `/img/hero.png`; `base` changes the prefix), with
  each path segment percent-encoded. An image the manifest does not know is left as it is.
- Without `widths` only sizes are read. With `widths`, each image gets one copy per width smaller than its own, in
  `public/_tupik-images/` (`variants` renames it; add it to `.gitignore`), in the original format or in `format`
  (`'webp'`, `'avif'`). A copy newer than its source is kept, so only changed images are processed again. SVG and
  GIF are measured and never resized; a JPEG turned by EXIF orientation reports the size the browser shows.
- In dev the manifest is read again when an image is added, changed or removed.
- `imageManifest({ dir, base?, include?, widths?, variants?, format? })` is the function behind the plugin, for a
  script or another bundler. It takes `sharp` (an injectable `SharpLike`) for a test or another build of the library.
- Limits: only files in the scanned folder, not images imported from `src/` through Vite's asset pipeline (their
  hashed URLs are not in the manifest), and no remote images. The copies are written into the public folder, not
  generated on request.

## Vite plugin

`tupikPages(options?)` → `Plugin[]`, imported from `@tupik/pages/vite`.

| Option | Default | Purpose |
| --- | --- | --- |
| `server` | `'src/server.ts'` | Server entry (default `{ fetch }`). |
| `client` | `'src/client.ts'` | Client entry (island hydration). |
| `outDir` | `'dist'` | Build output; client → `dist/client`, server → `dist/server/server.mjs`. |
| `target` | `'node'` | `'node'` or `'workers'` server build, or `'static'` for a site with no server (see [Static hosting](#static-hosting-target-static)). |
| `prerender` | `target !== 'workers'` | Write `prerender` pages, `staticPaths` files, `_redirects`, `_headers`, `speculation-rules.json`, `sitemap.xml`, `robots.txt` and `404.html` to `dist/client` after the build. |
| `prerenderConcurrency` | `1` | Pages the prerender renders at once; each file is written as it is rendered. |
| `renderMemo` | `true` | Dev only: keep the HTML of content files that did not change (see below). |
| `reactCompat` | `false` | Resolve `react`, `react-dom` and the React JSX runtimes to `preact/compat`. |
| `routeTypes` | `false` | Write `src/tupik-routes.d.ts` with the routes of the page files, for `href` (see [Typed links](#typed-links-href)). |
| `audit` | `{}` | Turn findings of the audit manifest into errors (see [Audit manifest](#audit-manifest-audit)). |
| `budgets` | none | Most bytes one prerendered page may send: `{ html, css, js }` (see [Bytes per route](#bytes-per-route-and-budgets-budgets)). |
| `checkLinks` | `false` | Fail the build when a prerendered page links to a page or an `id` that was not written (see [Internal links](#internal-links-checklinks)). |
| `seo` | `false` | Audit the prerendered pages and print the findings; `{ failOn }` fails the build (see [SEO audit](#seo-audit-seo)). |
| `preloadIslands` | `false` | Write a `<link rel="modulepreload">` for the island chunks of each prerendered page (see [Islands](#islands)). |
| `sourcemap` | not set | Source maps of the client build: `true`, or `'hidden'` for maps no script points at (see [Source maps](#source-maps-sourcemap)). |
| `incremental` | `false` | Reuse the prerendered pages of the last build whose `prerenderKey` did not change (see [Incremental builds](#incremental-builds-incremental)). |
| `timings` | `false` | Print one line after the build with the time of each phase: `client`, `server`, and `prerender` with its steps `import`, `render` (pages, each written as rendered), `write` and `audit`. |
| `llms` | `false` | Write `llms.txt`, `llms-full.txt` and one Markdown file per entry for the collections declared with `llms` (see [llms files](#llms-files-llms)). |

- **Dev:** `vite` serves pages through the server entry; assets `always: ['/@vite/client']`, `scripts: ['/src/client.ts']`
  (honoring `base`).
- **Build:** `vite build` builds the client (with `manifest.json`) then the server (one `server` entry);
  `virtual:tupik-pages/assets` resolves to real `scripts`/`styles` from the client manifest.
- **Virtual module:** `virtual:tupik-pages/assets` default-exports `PageAssets`. Types: `@tupik/pages/virtual`
  (`types: ["@tupik/pages/virtual", "vite/client"]`). `PageAssets { scripts?, always?, styles? }`.
- `PageAssets` can be passed manually to `createPages({ assets })`; tests can bypass Vite entirely.

### Render memo in dev (`renderMemo`)

Editing one Markdown file makes Vite evaluate the module that declares its collection again, and `defineCollection`
renders every file. With a few hundred files that is the wait after each save. The dev server keeps a memo: the HTML
and the table of contents of each file, keyed by a hash of its content (the content itself is compared on a hit)
and by the settings of its collection. A file that did not change is not rendered again.

- It is on in `vite` dev and never in a build, a preview or production: `defineCollection` only reads it when the
  dev server turned it on. `tupikPages({ renderMemo: false })` turns it off.
- It is kept while only `.md`/`.markdown` files change and dropped whole when any other file changes, because code
  can change how every file renders.
- A collection that uses the built-in renderer with plain options (`headingIds`, `html`, `slugs`, `highlight`,
  `smartypants`) is memoized as it is: those options are part of the key.
- A collection with a custom `render`, or with `transformInline`, `linkAttributes`, `image`, `transformCodeSpan` or a `markdown` function, is **not** memoized
  unless it sets `cacheKey`, a string that stands for everything those functions read besides the file:
  `defineCollection({ ..., cacheKey: 'glossary-' + glossaryVersion })`. The frontmatter handed to `render` is part
  of the key already. If a function reads other content files (a glossary built from the entries), derive the key
  from them, or leave it out and render everything.
- Entries from component modules (MDX) are not memoized: the compiler already caches them.

### React libraries (`reactCompat`)

`tupikPages({ reactCompat: true })` adds `resolve.alias` entries so that `react`, `react-dom`, `react-dom/client`,
`react-dom/server`, `react-dom/test-utils`, `react/jsx-runtime` and `react/jsx-dev-runtime` resolve to
`preact/compat` (the ids are matched whole: `react-router` keeps its name). A component library written for React
then renders through Preact, on the server and inside islands. Without the flag nothing changes.

Limits:

- It is `preact/compat`, not React: hooks, context, refs, portals, `forwardRef`, `memo` and `lazy` work. **React
  Server Components, streaming SSR and Suspense for data fetching do not**, so a library that needs them (or the
  Next.js runtime: `next/*`, server actions) does not run. Pages still render with one `renderToString`.
- The alias reaches only the code Vite bundles. With `target: 'node'`, dependencies are external in the server
  build, so list the React packages you use in `ssr.noExternal` (`environments.ssr.resolve.noExternal`); with
  `target: 'workers'` everything is already bundled.
- An interactive React component still has to be wrapped in `island()`; island props stay plain JSON, without children.
- A package that imports React internals, or checks `React.version` for 19-only APIs, may fail. Test each library.

### Audit manifest (`audit`)

Every build that prerenders also writes `dist/tupik-pages.json`, next to `client` and `server` (it describes the
site and is not served). One entry per page route:

```json
{
  "path": "/account",
  "file": "/pages/account.tsx",
  "access": "authenticated",
  "methods": ["GET", "POST"],
  "classes": { "pii": ["email"], "secret": ["passwordHash"] },
  "forms": [{ "action": null, "method": "POST", "access": "authenticated", "classes": { "secret": ["password"] } }],
  "mode": "dynamic",
  "prerendered": 0
}
```

A prerendered public page with `cache` also carries what the build measured:

```json
{
  "path": "/blog/:slug",
  "file": "/pages/blog/[slug].tsx",
  "access": "public",
  "methods": ["GET"],
  "classes": {},
  "forms": [],
  "cache": { "maxAge": 300, "staleWhileRevalidate": 86400 },
  "mode": "static",
  "prerendered": 42,
  "islands": [{ "name": "Counter", "classified": [] }],
  "bytes": { "html": 18230, "css": 9120, "js": 20480 }
}
```

- `access` is the rule in the words of the dev panel; `classes` are the data classes of the `props` schema (a
  `secret` field is listed and never rendered); `forms` lists `action` (`null`) and each named action with the
  classes of its input.
- `prerendered` counts the pages of the route the build rendered. A rendered route also has `islands`: each island
  on its pages, with the classified props fields it received (`{ "prop": "label", "field": "email", "class": "pii" }`).
  A route the build did not render has no `islands` key: its islands are not known.
- `mode` is how the route is served: `static` for a page that declares `prerender` (the build writes its HTML),
  `dynamic` for a page rendered per request.
- `cache` is the page `cache` (`maxAge` and `staleWhileRevalidate`, in seconds), listed only when the page sends it:
  a page that is not `access: 'public'` sends no `Cache-Control`, so it has no `cache` key.
- `bytes` is what the pages of the route weigh on disk, not compressed: for each of `html`, `css` and `js`, the
  largest page the build rendered, the same numbers as the table the build prints (see [Bytes per route and budgets](#bytes-per-route-and-budgets-budgets)).
  A route the build did not render has no `bytes` key: nothing was measured.
- The file has no dates and a stable order, so it can be committed or compared in CI: a diff of two builds shows a
  route that changed its access rule, stopped being static, lost its cache or grew.
- `version` stays `1` while fields are only added: `mode`, `cache` and `bytes` came after the first manifests, so a
  reader must accept keys it does not know.

Island props are public JSON in the HTML. `tupikPages({ audit: { failOnClassifiedIslandProps: true } })` fails when
a props field classified `pii` or `health` is passed to an island: the build lists every case after the prerender,
and the dev server answers such a page with a 500 that names the island and the field.

- A value is followed by what it is: a string equal to a classified value counts under any prop; a number or a
  boolean counts only under a prop with the name of its field. A value changed on the way (an email in lowercase,
  a name inside a sentence) is not found.
- Only rendered pages are checked: prerendered pages at build time, and in dev each page you open. A production
  server does not run the check.

### Bytes per route and budgets (`budgets`)

After the prerender the build prints what each route sends, taking the largest page of a route with parameters:

```text
tupik-pages: bytes per route (not compressed; the largest page of each route)
  route        pages       html        css         js
  /                1     2.1 kB     6.4 kB        0 B
  /blog/:slug     42     9.8 kB     6.4 kB        0 B
  /pricing         1     3.0 kB     6.4 kB    14.2 kB
```

A page without islands shows `0 B` of JavaScript: it loads no script.

- `html` is the document as written. `css` and `js` are the files of `dist/client` the document links, measured on
  disk and not compressed. With the client manifest, a script also counts the chunks it imports and their styles,
  and each island on the page counts its own chunk, found by the name its file derives (`islands/Counter.tsx` for
  `Counter`, `islands/admin/UserTable.tsx` for `admin-UserTable`).
- A file of another origin (a CDN script, a font service) is not counted.
- What the islands of a page load later with `import()`, such as the [lazy routes](#lazy-routes) of a client-side router, is
  not in `js`, and no budget checks it: the page does not send it. The table then has one more column, `js on demand`, with all of those
  scripts together, and the manifest has `bytes.jsOnDemand`. An island without a chunk of its own (an eager glob) is
  part of the client entry, and what it loads later is not listed.

`tupikPages({ budgets: { js: 30_000, css: 20_000, html: 100_000 } })` fails the build when a prerendered page is
over a budget, naming the page, its route and the kind:

```text
tupik-pages: over the budget (`budgets`, bytes not compressed):
  /pricing: js is 34120 B, over the budget of 30000 B
```

Each budget is a whole number of bytes for one page; a kind left out has no limit, and `js: 0` allows only pages
without islands. Pages the build does not render (no `prerender`) are not measured.

### Source maps (`sourcemap`)

`tupikPages({ sourcemap })` writes a `.map` file next to each script of `dist/client`, the chunks of lazy routes included:

| Value | `.map` files | `sourceMappingURL` comment | For |
| --- | --- | --- | --- |
| not set | as `build.sourcemap` of the Vite config, off by default | | |
| `false` | no | no | |
| `true` | yes | yes | Reading the source in the developer tools of any visitor. |
| `'hidden'` | yes | no | Sending the maps to an error collector. |

**A map contains your source code** (`sourcesContent`), and `dist/client` is the folder you publish. `'hidden'` only
removes the comment: whoever asks for `assets/client-abc123.js.map` still gets it. Send the maps to the collector and
delete them before the deploy:

```bash
vite build && your-collector upload dist/client && find dist/client -name '*.map' -delete
```

The server bundle is not affected, and `budgets` does not count the maps.

### Internal links (`checkLinks`)

`tupikPages({ checkLinks: true })` reads the prerendered HTML and fails the build when an `href` that starts with `/`
or `#` has no target: the page must be a file of the build (found by its path, with or without the trailing slash,
or by its output file) and a fragment must be an `id` of the page it points at. Each `page -> href` is listed once:

```text
tupik-pages: broken internal links (`checkLinks`):
  /blog/hello -> #instal (no id "instal" on /blog/hello)
  /blog/hello -> /docs/setup#node (no id "node" on /docs/setup)
  /pricing -> /plans (no such page)
```

- Not checked: other origins and schemes (`https:`, `mailto:`, `tel:`, `data:`, `javascript:`, `//host`), relative
  links, and links to a file with an extension other than `.html` or `.md` (`.css`, `.png`, `.xml`, ...). The query
  string is dropped; `#` and `#top` always pass.
- A link to a page rendered per request (no `prerender`) passes when it matches the route, and its fragment is not
  checked. A link to an app route that is not a page (an API route) is reported as missing.
- The markup is read as a browser reads it: the text of `script`, `style`, `title` and `textarea`, comments and CDATA in a
  drawing hold no links, a comment or quoted value that never ends takes the rest of the page, and the first of a
  repeated attribute counts. Markup inside the `style`, `title` or `script` of an SVG is read as text too.
  `--!>` ends a comment as `-->` does, and an end tag may carry more than its name: `</script x>` closes a `<script>`.
- Cost: every prerendered file stays in memory until the check passes and is only then written, so a failed check
  writes no page. Without the option each file is written as soon as it is rendered.

### SEO audit (`seo`)

`tupikPages({ seo: true })` reads the prerendered HTML after the build and prints what it finds. Off by default, and it
only reports until `failOn` is set:

```ts
tupikPages({
  seo: {
    failOn: 'error', // or 'warning', for any finding; left out, the build never fails for the audit
    rules: { placeholder: 'off', 'heading-order': 'error' },
    exclude: (path) => path.startsWith('/embed/'),
  },
});
```

```text
tupik-pages: seo: 1 error, 1 warning
  /blog/hello error img-alt: <img src="/cover.png"> has no alt; use alt="" for a decorative image
  /pricing warning heading-order: <h4> "Plans" comes after <h2>; a level is skipped
```

| Rule | Severity | A page passes when |
| --- | --- | --- |
| `title` | error | It has one `<title>`, not empty. |
| `description` | error | It has one `<meta name="description">`, not empty. |
| `lang` | error | `<html lang>` is a language tag such as `en` or `pt-BR`. |
| `h1` | error | It has exactly one `<h1>`. |
| `heading-order` | warning | No heading is more than one level below the heading before it. |
| `img-alt` | error | Every `<img>` has `alt`; empty is right for a decorative image. |
| `canonical` | error | If declared: one link, an http(s) URL or a path on the site, and the same address as `og:url`. |
| `open-graph` | warning | If it has any `og:` tag: `og:title`, `og:description` and `og:image` are there, the image as an absolute URL. |
| `json-ld` | error | Every JSON-LD block parses, is an object with `@context` (or a list of them), and no `@id` repeats inside a `@graph`. |
| `links` | error | Every internal link has a target, by the rules of [`checkLinks`](#internal-links-checklinks). |
| `placeholder` | warning | No `[object Object]` or dummy text ("lorem ipsum" as a whole line, or followed by "dolor") in the text (code samples aside) or in the title and descriptions, and none of these is just `TODO`, `TBD`, `FIXME`, `Untitled`, `undefined`, `null` or `NaN`. |

- A page with `noindex` in its robots meta tag, and `404.html`, skip `description`, `canonical` and `open-graph`.
- `rules` sets a rule to `'error'`, `'warning'` or `'off'`; `exclude` leaves a page out, and links to it still count.
- `placeholder` does not look at the element: a heading or list item that is only "Lorem Ipsum", as in an article about it, is
  reported too. Leave that page out with `exclude`, or turn the rule off.
- The audit reads the markup of the prerendered pages: no network, no score, and the same files give the same list. It
  does not judge the text, compare pages with each other, or see a page rendered per request or what a script adds.
- Cost: as with `checkLinks`, every prerendered file stays in memory until the audit ends, so a build that fails writes
  no page.
- `auditSeo(files, options?)` from `@tupik/pages` is the same audit over any list of `StaticFile` (the result of
  `renderStatic`, for example). It returns `{ path, rule, severity, message }[]` and never throws for a finding. Its
  options are `rules`, `exclude`, and the `base` and `routes` of `checkLinks`.

### Incremental builds (`incremental`)

Off by default: every build renders every page. `tupikPages({ incremental: true })` keeps the pages of the last
build and reuses the ones that declare a key that did not change, without running their loader:

```tsx
// src/pages/blog/[slug].tsx
export default definePage({
  access: 'public',
  prerender: () => cms.listSlugs().then((slugs) => slugs.map((slug) => ({ slug }))),
  // A string that changes whenever what this page shows changes: a revision, an updatedAt, a content hash.
  prerenderKey: ({ slug }) => (slug === undefined ? undefined : cms.revisionOf(slug)),
  props: Post,
  load: (ctx) => cms.post(ctx.params['slug'] ?? ''),
  component: PostPage,
});
```

```text
tupik-pages: prerendered 1204 pages
tupik-pages: incremental: reused 1198 of 1204 prerendered paths
```

A page is reused only when all of this holds; otherwise it renders:

1. It declares `prerenderKey`, a string or a function of the parameter set (with i18n, `locale` is among them), and
   the key is the one it had in the last build. A page without a key, or whose function returns `undefined`, always
   renders. A path is never reused for its address alone.
2. The fingerprint of the build is the same: every file of the server bundle, the client manifest, the lock file
   found from the Vite root upwards, the version of `@tupik/pages`, the Node.js version and the base path.
3. The stored page is intact: its hash matches the one written with it.

What the fingerprint covers changes every page at once: the code of a page, a layout or a component, the options of
`createPages`, the Markdown options of a collection (`smartypants`, callbacks, a highlighter) and any content the
bundle imports. So content loaded with `import.meta.glob` is part of the bundle, and editing one Markdown file
renders the whole site again. The key decides page by page only for data read from outside the bundle: a file the
loader reads, a CMS, a database.

- The key is all the build compares for that data. A page whose data changed under the same key keeps its old HTML:
  the key must stand for everything the page shows, including lists of other entries (a home that lists the posts
  needs a key made of all of them) and anything read from `process.env` or the clock while it renders. The
  environment is not in the fingerprint: use one cache folder per environment when pages differ between them.
- A dependency that changed without a change to the lock file (a linked folder, a project with no lock file) is not
  seen. Delete the cache folder to render everything.
- Always produced again: `staticPaths` files, `404.html`, `_redirects`, `_headers`, `sitemap.xml`, `robots.txt` and the
  llms files. A reused page goes through every other step as a rendered one does, with the same bytes: `checkLinks`, `seo`,
  `budgets`, the bytes table, the audit manifest (its islands are replayed) and `preloadIslands`.
- With `llms: true`, a build that reused a page and would write different llms files than the last one renders
  everything again: a collection created inside the loader of a reused page would be missing from them. Declare
  collections at module level.
- The cache is `<outDir>/.tupik-cache` (an index and one file per stored page), outside `client`, so it is not
  published. `incremental: '.cache/pages'` puts it elsewhere, relative to the Vite root, for a CI that restores a
  folder between runs; a folder inside `<outDir>/client` or `<outDir>/server` is refused. Restore it only from a
  build you trust: a stored page is written to the site as it is.
- A cache that is missing, damaged, of another format or from another fingerprint is ignored with one log line, and
  the build renders everything. A build that fails keeps the cache of the last one that passed.

## Testing a component at a route (`@tupik/pages/testing`)

A component that reads `location.pathname` or `location.search` needs an address before it renders in a test.
`mountRoute` sets it, renders the component and puts everything back:

```tsx
// @vitest-environment jsdom
import { afterEach, expect, it } from 'vitest';
import { mountRoute, type MountedRoute } from '@tupik/pages/testing';

function Results({ limit }: { limit: number }) {
  const query = new URLSearchParams(location.search);
  return <p>{`${location.pathname}: ${query.getAll('tag').join(', ')} (${limit})`}</p>;
}

let page: MountedRoute<{ limit: number }> | undefined;
afterEach(() => page?.unmount());

it('lists the tags of the address', () => {
  page = mountRoute(Results, {
    route: '/shops/:shop',
    params: { shop: 'tea house' },
    query: { tag: ['green', 'black'], page: undefined },
    props: { limit: 10 },
  });
  expect(page.url).toBe('/shops/tea%20house?tag=green&tag=black');
  expect(page.container.textContent).toBe('/shops/tea%20house: green, black (10)');

  page.rerender({ limit: 20 }); // same address, new props
  expect(page.container.textContent).toContain('(20)');
});
```

The tests need [jsdom](https://github.com/jsdom/jsdom) (`pnpm add -D jsdom`), through the comment above or
`environment: 'jsdom'` in the Vitest config. `@tupik/pages` does not install it.

To render with something else, set only the address:

```tsx
import { render } from 'preact';
import { setTestRoute } from '@tupik/pages/testing';

const { url, restore } = setTestRoute({ route: '/search', query: '?q=tea', hash: 'results' });
render(<Search />, document.body); // location.search is '?q=tea'
render(null, document.body);
restore(); // the address from before
```

| Function | What it does |
| --- | --- |
| `routeUrl(options)` | Returns the address as text. Pure: it works in Node without a DOM. |
| `setTestRoute(options)` | Puts it in `location` with `history.replaceState`; returns `{ url, restore }`. |
| `mountRoute(Component, options)` | Sets the address and renders; returns `{ container, url, rerender, unmount }`. Also takes `props` and `container`. |

| Option | Accepts |
| --- | --- |
| `route` | A pattern (`/posts/:slug`, `/docs/*path`) or a path. It starts with `/`. A `?` or `#` in it cannot be combined with `query` or `hash`. |
| `params` | The parameters of the pattern, checked and encoded as in [`href`](#typed-links-href). |
| `query` | An object, or text with or without the `?`. In an object, an array repeats the key, `null`, `undefined` and `[]` are left out, and `''` stays as `key=`. |
| `hash` | The fragment, with or without the `#`. |

A `query` or `hash` given as text keeps its `%` escapes; spaces, quotes, non-ASCII characters and an inner `#` are encoded.

- **The helper is not a router.** It prepares the address and renders one component: it does not check that the route
  exists, run a loader or a layout, or pass the parameters to the component. To test screens, mount a component that
  renders the [`<Router>`](#client-side-router-tupikpagesrouter).
- `unmount` removes the container the helper added to `document.body`. A `container` you pass is emptied and stays. The
  rest of the body is not touched, and a second call does nothing.
- If a render throws, the container and the address are cleaned up before the error reaches the test.
- Effects and state updates run later, as Preact schedules them: wait for them with `vi.waitFor`.
- With two addresses set at the same time, undo them in reverse order.

## Deployment

### Static hosting (`target: 'static'`)

For a site where every page is prerendered, `tupikPages({ target: 'static' })` makes the build prove it and leave
only files:

- The build **fails** when a page does not declare `prerender`, listing each one (`/account (/pages/account.tsx)`),
  and when a prerendered page takes a form post (`action` or `actions`), since nothing would answer it.
- After the prerender `dist/server` is removed: `dist/client` is the whole site, ready for any static host. The
  server bundle is still built first, and runs once in Node to render the pages.
- `prerender` is always on, and `prerender: false` is refused. The audit manifest and `budgets` work as in any build.
- Only the pages of `createPages` are checked. A route you register on the app yourself is served only if
  `staticPaths` lists it; `redirects` and `headers` become `_redirects` and `_headers`, which the host must support.

### Node.js

```ts
import { serve } from '@tupik/node';
import { withStatic } from '@tupik/pages/node';
import app from './dist/server/server.mjs';

serve(withStatic(app, { dir: 'dist/client' /*, prefix? */ }), { port: 3000 });
```

`withStatic(app, { dir, prefix?, headers? })` serves files from `dir` (e.g. `dist/client`) and falls back to `app.fetch`. A prerendered
`/about` is served from `about.html` or `about/index.html`, whichever the build wrote.

- **Headers.** Each file carries the security headers of the static build (see [Security headers](#security-headers)).
- **Validators.** Each file has a strong `ETag`: the SHA-256 of its bytes, cut to 128 bits, cached per path, size and
  modification time. A `GET` or `HEAD` whose `If-None-Match` lists that tag (weak comparison, a list, or `*`) gets
  `304 Not Modified` with no body. The 304 keeps the `ETag`, `Cache-Control`, `Vary: accept-encoding` and the security
  headers. `withStatic` does not encode files or serve byte ranges, so one tag covers the only representation.
- **Cache.** Files under `/assets/` are `immutable`; the rest are `no-cache`, so a browser revalidates them and a
  changed page is sent again with a new tag.

### Cloudflare Pages

Cloudflare Pages has no `html_handling` setting. It serves `about.html` at `/about` on its own, so
`createPages({ htmlFiles: 'file' })` keeps the URLs without a trailing slash there.

### Cloudflare Workers

Build with `tupikPages({ target: 'workers' })`, then:

```jsonc
// wrangler.jsonc
{
  "main": "dist/server/server.mjs",
  "assets": { "directory": "dist/client", "html_handling": "drop-trailing-slash" }
}
```

`src/server.ts` `export default { fetch }` is a Workers module; static assets are served by Workers Assets. Tupik's default is `trailingSlash: 'never'` and prerendering writes `about/index.html`; Workers Assets defaults to `auto-trailing-slash`, which redirects `/about` to `/about/` against the canonical URL, so keep `drop-trailing-slash`. With `createPages({ trailingSlash: 'always' })`, pair it with `"html_handling": "auto-trailing-slash"` (or `"force-trailing-slash"`) instead.

`_headers` and `_redirects` in `dist/client` are read by Workers Assets, but they apply only to static asset responses, not to responses the Worker renders, such as a page or a redirect the app answers.

## Key API

| Export | Purpose |
| --- | --- |
| `createPages(options)` | Module of page routes plus `notFound`; `pages`, `root`, `assets`, `lang`, `title`, `document`, `dev`, `overlay`, `viewTransitions`, `prefetch`, `prefetchRules`, `formLimit`, `origins`, `schemaConverter`, `staticPaths`, `redirects`, `sitemap`, `robots`, `i18n`, `trailingSlash`, `htmlFiles`, `htmlAttrs`, `head`, `headers`. |
| `localePath(path, locale, i18n)` | Address of a path in a locale, for links and `hreflang`; `I18nOptions`. |
| `definePage(page)` / `isPage(v)` | Declare a page (`access` required; `load` requires `props`; optional `action`, `actions`, `cache`, `prerender`, `prerenderKey`, `head`). |
| `defineLayout(C, { head? })` / `isLayout(v)` | Folder layout for `_layout.tsx`; receives `children` and `page`; optionally contributes head tags. |
| `notFound()` / `actionError(errors, status?)` | Render `_404`; reject a form post with messages. |
| `fieldProps(schema, field)` / `enhanceForms(root, schema, options?)` | Input attributes from the schema of a form; validation in the browser before the post. `FieldProps`, `EnhanceFormsOptions`. |
| `island(name, Component, options?)` | Mark an island (`hydrate` strategy); `ISLAND_TAG`, `serializeProps`. |
| `navigationHead(options)` | View transition and speculation rule tags. |
| `prerenderPaths` / `collectPrerenderPaths` / `renderStatic` / `renderStaticEach` / `renderNotFound` / `fileOf` / `fillPattern` | Static generation pieces. |
| `defineCollection` (`@tupik/pages/content`) | Markdown collections with a cut schema, `slug`/`base`, `markdown` options and a `toc` per entry; MDX modules give `Content`. |
| `defineCollectionAsync` (`@tupik/pages/content`) | The same, for a `render` that returns a promise. |
| `llmsFiles(entries)` (`@tupik/pages/content`) | The llms files of the entries a collection recorded; written by `tupikPages({ llms })`. |
| `defineData` / `checkReferences` (`@tupik/pages/content`) | JSON/YAML collections, and a check that reference fields name existing entries. |
| `renderMarkdown` / `renderMarkdownWithToc` (`@tupik/pages/content`) | Safe Markdown to HTML; heading ids, tables, images and a table of contents. |
| `mapText(source, fn)` (`@tupik/pages/content`) | Apply `fn` to the text of an inline source, outside links, HTML tags and code. |
| `rssFeed(options)` / `RSS_CONTENT_TYPE` (`@tupik/pages/feed`) | RSS 2.0 feed as a string. |
| `Image`, `fromManifest`, `cloudflareImages`, `queryLoader` (`@tupik/pages/image`) | Images with fixed size and `srcset`, built by a loader or read from the images manifest. |
| `tupikImages(options)` / `imageManifest(options)` (`@tupik/pages/images`) | Build only, with `sharp`: sizes of local images and `srcset` copies; `virtual:tupik-pages/images`. |
| `hydrateIslands(modules, root?)` (`@tupik/pages/client`) | Hydrate `<tupik-island>` elements; `islandNameOf`. |
| `reportErrors(options)` / `errorEndpoint(dsn, endpoint?)` (`@tupik/pages/client`, also the index) | Opt-in report of browser errors to a collector, by a public DSN; `ReportErrorsOptions`. |
| `renderPage(...)` / `defaultDocument` / `escapeHtml` | SSR a single page / HTML shell; `PageAssets`, `DocumentParts`. |
| `fileToPattern(file)` / `pageRoutes(files, root)` | Route mapping. |
| `href(pattern, params?)` | Address of a route, with the parameters checked against the pattern; `PatternParams`, `HrefPattern`, `RegisteredRoutes`. |
| `checkLinks(files, options?)` | The internal-link check behind `tupikPages({ checkLinks })`, over the prerendered files. |
| `auditSeo(files, options?)` | The audit behind `tupikPages({ seo })`, over the prerendered files; `SeoFinding`, `SeoRule`, `SeoSeverity`, `SeoAuditOptions`. |
| `robotsFile(origin?, options?)` / `AI_CRAWLERS` | The `robots.txt` file `createPages({ robots })` writes; known crawler tokens. `RobotsRule`, `RobotsOptions`. |
| `consentScript(options)` / `consentGate()` | Third-party script that waits for consent; the inline script that loads the granted ones. `ConsentScriptOptions`. |
| `readConsent()` / `writeConsent(choice)` (`@tupik/pages/client`, also the index) | The stored choice, in the format of the gate; `ConsentChoice`. |
| `jsonLdGraph(nodes)` | One schema.org `@graph` for `PageHead.jsonLd`, with unique `@id`s; `JsonLdNode`. |
| `routeTypes(files, root)` | Source of the declaration file with the routes, the one `tupikPages({ routeTypes })` writes. |
| `tupikPages(options)` (`@tupik/pages/vite`) | Vite plugin; `virtual:tupik-pages/assets`. |
| `withStatic(app, { dir, prefix?, headers? })` (`@tupik/pages/node`) | Node static + app fallback; the build's security headers and `ETag` / `304`. |
| `Router`, `Link`, `useRouter()` (`@tupik/pages/router`) | Screens in one Preact tree, inside nested layouts, in the browser; `RouteDefinition`, `RouteLoader`, `RouteProps`, `LayoutProps`, `RouteErrorProps`, `RouteErrorInfo`, `NavigateOptions`. |
| `ErrorBoundary` (`@tupik/pages/router`) | A fallback for a part of a tree that throws; `ErrorBoundaryProps`, `ErrorFallbackProps`. |
| `tk:navigation-start` / `tk:navigation-end` | Events of `window` around each navigation of the Router; `NavigationStartDetail`, `NavigationEndDetail`. |
| `matchPath(pattern, pathname)` / `matchRoutes(routes, pathname)` / `parseRouteUrl(url)` (`@tupik/pages/router`) | Pure matching of an address, the inverse of `href`. |
| `routeUrl(options)` / `setTestRoute(options)` / `mountRoute(Component, options)` (`@tupik/pages/testing`) | Tests in jsdom: the address of a route, and a component rendered at it; `RouteTestOptions`, `MountedRoute`. |
| `PageAssets`, `Page`, `PageProps`, `PageContext`, `PageHead`, `LayoutPage`, `LoaderResult`, … | Types. |

## Limits of the MVP

- Forms are a page `action` or named `actions` behind **one access rule per page**; no server actions, no API routes inside `pages`.
- **Preact** (not React; `reactCompat` aliases React libraries to `preact/compat`); no streaming SSR/Suspense; whole-page `renderToString`.
- **The client-side router is minimal** ([`@tupik/pages/router`](#client-side-router-tupikpagesrouter)): browser only, with lazy screens but without data loaders, and its layouts are not the `_layout.tsx` files. Between pages, navigation is a full load, and view transitions run there.
- **Islands are plain-JSON props**; no children, no shared state between islands, no partial island re-render.
- **Static pages carry no props**; data pages must declare `props` and a `load`.
- Auth is delegated to Tupik `access` + `createApp({ authenticate })`; no session handling is bundled.
- No `_app`/`_document` file conventions beyond `document`. `i18n` prefixes routes by locale, without language detection or translated URL segments. `Image` builds URLs and `@tupik/pages/images` writes fixed-width copies at build time; nothing resizes on request.
- Data-class **cutting** strips secrets from rendered props; `pii`/`health` are marked for auditing, not hidden.

## Versioning and stability

`@tupik/pages` is 0.x. Within it:

- A minor release (0.2 to 0.3) may change behaviour and types, and may remove what an earlier minor announced.
- A patch release (0.2.1 to 0.2.2) never breaks a documented API.
- A removal is announced one minor ahead: the release before it notes the deprecation in the CHANGELOG, and the next minor removes it.
- Version 1.0 comes when `createPages`, `definePage` and `defineCollection` are stable. From then on their options and return types change only in a major release.
- The public surface, the names every subpath exports, is snapshotted in [`api-surface.json`](https://github.com/CodeHamper/tupikjs/blob/main/packages/pages/api-surface.json) and
  checked in CI after the build (`pnpm pages:surface`). A pull request that adds, renames or removes an export updates
  the snapshot on purpose, in the same pull request (`pnpm pages:surface:update`), so the change is seen in review.

## License

MIT

## Recipe: one build from staging to production

Promoting the build that staging tested, instead of building again for production, only works when nothing of the
environment was written into it. Vite replaces `import.meta.env.X` (and `define`) with its value while it builds, in
the client bundle and in the server bundle: a URL read that way belongs to the environment of the build. Read what
differs between environments when the app runs.

**1. Declare the environment once, and say which variables the browser may know.**

```ts
// src/env.ts
import { defineEnv, oneOf, secret, url } from '@tupik/env';

export const definition = defineEnv({
  API_URL: url(),
  STAGE: oneOf(['staging', 'production']),
  SESSION_SECRET: secret({ minLength: 32 }),
});

/** The only variables that leave the server. A secret or a binding listed here throws. */
export const PUBLIC = ['API_URL', 'STAGE'] as const;
```

**2. Read it at startup (Node.js, Bun) or per request (Workers), never at build time.**

```ts
// src/app.ts
import { createApp, createModule } from '@tupik/core';
import { publicEnv } from '@tupik/env';
import type { InferEnv } from '@tupik/env';
import { definition, PUBLIC } from './env.js';

export function createSite(env: InferEnv<typeof definition>) {
  const config = createModule().get('/config.json', {
    access: 'public',
    // Generated per request from the running environment, and never stored by a cache between two deploys.
    handler: (ctx) => ctx.header('cache-control', 'no-store').json(publicEnv(definition, env, PUBLIC)),
  });
  const pages = createPages({ pages: import.meta.glob('./pages/**/*.tsx', { eager: true }), assets });
  return createApp().register(config).register(pages).notFound(pages.notFound);
}

// src/node.ts: the values of the machine that runs the build, not of the one that built it
serve(withStatic(createSite(definition.parse()), { dir: 'dist/client' }), { port: 3000 });
```

On Workers the variables arrive with the request: `withEnv(definition, (request, env, ctx) => app.fetch(request, env, ctx))`
validates them once per isolate and passes the typed values on, and `app.fetch` keeps them as `ctx.runtime.env`, where a
loader reads them.

**3. Give the values to the browser at runtime.** A page rendered per request passes them as props, from its
loader to its islands. A prerendered page is one HTML file for every environment, so its islands ask the route:

```ts
// src/islands/public-config.ts
export interface PublicConfig {
  readonly API_URL: string;
  readonly STAGE: 'staging' | 'production';
}

let loaded: Promise<PublicConfig> | undefined;

/** One request per page, shared by every island that asks. */
export const publicConfig = (): Promise<PublicConfig> =>
  (loaded ??= fetch('/config.json').then((response) => response.json() as Promise<PublicConfig>));
```

- `publicEnv` copies only the names listed and refuses a `secret()`, a binding, a name `defineEnv` does not declare
  and a value that is not a string, a number or a boolean. What it returns is public: anyone can open
  `/config.json`. A publishable key belongs there; a token that grants anything does not.
- `import.meta.env.DEV`, `PROD`, `MODE` and `BASE_URL` describe the build itself and stay as they are. Search the
  source for any other `import.meta.env.` before promoting a build: each one is a value frozen at build time.
- What a prerendered page shows is frozen too. An absolute URL written into the HTML (`sitemap.origin`, a canonical
  link, `hreflang`, an Open Graph image) is the one of the build: give staging the public origin of production and
  keep it out of search engines at the host, or render those pages per request, or accept one build per
  environment for them. The same holds for the Vite `base`.
- With `target: 'static'` there is no server to answer `/config.json`: serve that one file from the host, written
  by the deploy of each environment, or keep one build per environment.
- Check the promotion itself: the artifact that goes to production has the hash of the one staging ran.

## Recipe: run Tupik next to a legacy server during a migration

Moving a site page by page does not need a second domain or a rule per path in the CDN. Put the Tupik app in front,
let it answer every request one of its routes matches, and send the rest to the server you are migrating from.
`app.matches(request)` is the test: it is true when a route answers that method and path, so nothing has to keep a
list of migrated URLs in sync with the pages folder.

```ts
// server.ts (Node.js)
import { serve } from '@tupik/node';
import { withStatic } from '@tupik/pages/node';
import app from './dist/server/server.mjs';

const LEGACY = 'http://127.0.0.1:4321'; // the legacy server, reachable only from this machine

// Headers that describe one connection, not the message: they are never forwarded.
const HOP = ['connection', 'keep-alive', 'proxy-authenticate', 'proxy-authorization', 'te', 'trailer', 'transfer-encoding', 'upgrade'];

async function legacy(request: Request): Promise<Response> {
  const from = new URL(request.url);
  const headers = new Headers(request.headers);
  for (const name of [...HOP, 'host']) headers.delete(name);
  // Replace, never append: a value the client sent must not reach the legacy server as if the proxy wrote it.
  headers.set('x-forwarded-host', from.host);
  headers.set('x-forwarded-proto', from.protocol.slice(0, -1));
  const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
  const response = await fetch(new URL(from.pathname + from.search, LEGACY), {
    method: request.method,
    headers,
    redirect: 'manual', // a redirect of the legacy server goes to the browser, it is not followed here
    signal: request.signal,
    ...(hasBody ? { body: request.body, duplex: 'half' } : {}),
  });
  const out = new Headers(response.headers);
  // `fetch` already decoded the body, so the encoding and the length of the original no longer describe it.
  for (const name of [...HOP, 'content-encoding', 'content-length']) out.delete(name);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: out });
}

const site = {
  fetch: async (request: Request): Promise<Response> => (app.matches(request) ? app.fetch(request) : legacy(request)),
};

serve(withStatic(site, { dir: 'dist/client' }), { port: 3000 });
```

The order is: a built file in `dist/client`, then a Tupik route, then the legacy server. Migrating a page is adding
its file under `pages/`; from the next deploy that URL stops reaching the legacy server.

**When it fits.** A large site that moves over weeks, where both servers can run side by side and share one public
origin. For a small site, or one whose pages all depend on the same client-side state, moving everything at once is
less work than keeping two servers alive.

**What to check before trusting it:**

- **Match is method and path.** A `POST` to a path where Tupik only has the `GET` page does not match and goes to the
  legacy server. Migrate a page together with its form (`action`), or the post lands on a server that no longer
  renders that page.
- **404.** Unknown URLs never reach the Tupik fallback, so `pages/_404` renders only for `notFound()` in a loader or an
  action; every other 404 is the legacy one. Do not fall through to the legacy server on a Tupik 404: the body may be
  read already, and the loader has run.
- **Cookies.** Both servers see the same `Cookie` header and both can `Set-Cookie` on the same origin. The session
  must be readable by both (same secret, same format) or be owned by one of them, and two cookies with one name and
  different `Path` or `Domain` will not replace each other. Copying `Headers` keeps each `Set-Cookie` as its own
  line; do not rebuild the headers from a plain object, which joins them.
- **Host and scheme.** The legacy server sees `127.0.0.1:4321`. Tell it to trust `X-Forwarded-Host` and
  `X-Forwarded-Proto` from this proxy only, or its absolute URLs, redirects and `Secure` cookies come out wrong. The
  same applies to Tupik form posts behind your own proxy: see `createPages({ origins })`.
- **Client address.** If the legacy server rate-limits or logs by IP, forward the address your own edge gives you.
  Do not pass on an `X-Forwarded-For` you did not write.
- **Headers on both sides.** `createPages({ headers })` covers only what Tupik renders. A `Content-Security-Policy`
  on migrated pages and none on the legacy ones is two policies on one origin: set them in both, or in the proxy.
- **Streaming.** The response body is passed through as a stream, so a legacy page streamed by its framework arrives in chunks, as long as nothing in front buffers it. Compression is the catch: `fetch` decodes
  the legacy body and the snippet sends it on uncompressed. Compress at the edge, or send
  `accept-encoding: identity` to the legacy server and compress once in front.
- **Caching.** A page that moved keeps its URL and changes its HTML. Purge the CDN for that path on the deploy, and
  compare `Cache-Control` between the two servers (see the page `cache` option).
- **Assets.** Both builds may write to `/assets/` or `/_astro/`, `/_next/`. `withStatic` answers first for files in
  `dist/client`; everything else under those prefixes must still reach the legacy server, and no file name may exist
  in both.

**Limits.**

- **No WebSocket or other `Upgrade`.** `fetch` cannot proxy a connection upgrade. A legacy dev server with HMR, or a
  page that opens a WebSocket to its own origin, needs a real reverse proxy (nginx, Caddy, the CDN) for that path.
- **The snippet is Node.** On Cloudflare Workers the same shape works with a `fetch` to the legacy origin, but a
  Worker cannot reach `127.0.0.1`: the legacy server needs a public or tunnelled address, and its own protection.
- **Two servers, two deploys.** Client-side navigation of the legacy app
  does not know which URLs moved. A link from a legacy page to a migrated one must be a full page load; a prefetch
  of route data for a migrated path fails on the legacy side.
- **One more hop.** Every legacy request pays a local `fetch`, and its body is decoded and copied. That is fine for a
  migration and a poor permanent design.
- **It is a recipe, not an API.** The package ships no proxy: timeouts, retries, request size limits and the answer
  for a legacy server that is down are yours to decide. When it is down the `fetch` in `legacy` rejects: catch it
  there and answer 502.
