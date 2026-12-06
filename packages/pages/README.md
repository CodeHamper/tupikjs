# @tupik/pages

**Preact SSR + islands on Tupik routes.** Every page is a `GET` route with required `access`, and its loader output is
cut to the declared `props` schema: undeclared fields are dropped and `secret` data-class fields never reach the HTML
(`pii`/`health` are rendered but auditable). A Vite plugin wires the client, and deployment targets Node or
Cloudflare Workers.

> **Not published yet.** `@tupik/pages` is a private workspace package while the MVP settles; the commands below are
> what installing it will look like once it ships.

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

```tsx
// src/pages/users/[id].tsx
import { classify } from '@tupik/core';
import { definePage } from '@tupik/pages';
import { z } from 'zod';

const Props = classify(
  z.object({ id: z.string(), name: z.string(), email: z.string(), passwordHash: z.string() }),
  { email: 'pii', passwordHash: 'secret' },
);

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

See [`examples/pages-preact`](../../examples/pages-preact) for a complete app.

## `definePage`

```ts
definePage({
  access: 'public' | 'authenticated' | Access, // required; runs before `load`, like any Tupik route
  props: StandardSchemaV1,                     // required when `load` is set; output schema the props are cut to
  load: (ctx) => data | Response,              // `ctx.redirect(...)` or any `Response` replaces the page
  component: (props) => VNode,                 // Preact component; `props` = schema output after the cut
  title: string | ((props) => string),         // document title (default: `createPages({ title })`)
});
```

- A page **without** `load` is static; it must not declare `props`.
- `props` uses any **Standard Schema v1** (Zod, Valibot, …); pass `schemaConverter` for schemas without JSON Schema.
- Cutting: undeclared fields are dropped; `secret` fields are removed; `classify(schema, { field: 'pii' | 'secret' })`
  marks fields. `dev: true` validates output and **throws** on a returned secret instead of silently cutting.
- Unknown fields are not rendered; props given to an island are public JSON.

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
| `pages/users/[id]/posts.tsx` | `/users/:id/posts` |
| `pages/_layout.tsx` | layout of the folder (`defineLayout`), not a route |
| `pages/_404.tsx`, `pages/_500.tsx` | error pages, not routes |
| `pages/_components/*` | **not routes** (`_`-prefixed skipped) |
| `pages/(marketing)/about.tsx` | `/about` (route group `(…)` skipped in URL) |

## Islands

```tsx
// src/islands/Counter.tsx
import { useState } from 'preact/hooks';
import { island } from '@tupik/pages';

export default island('Counter', function Counter() {
  const [n, setN] = useState(0);
  return <button onClick={() => setN(n + 1)}>{n}</button>;
});
// island(name, Component, { hydrate: 'load' | 'idle' | 'visible' | 'media', media? })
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
- `assets.scripts` (client entry) is added only to pages that rendered an island; `styles` always; `always` always.

## Layouts and error pages

```tsx
// src/pages/_layout.tsx: wraps every page in pages/ and below; nested layouts wrap from the outside in
import { defineLayout } from '@tupik/pages';

export default defineLayout(({ children }) => <main>{children}</main>);
```

- A `_layout.tsx` without a `defineLayout` default export is a plain shared component and is not applied.
- `pages/_404.tsx` renders for `notFound()` in a loader or action and, with `app.register(pages).notFound(pages.notFound)`,
  for unknown URLs a browser asks for (`Accept: text/html`). API clients still get the JSON 404.
- `pages/_500.tsx` renders when a page throws. The error is logged; its message never reaches the HTML.
- Error pages are static pages (no `load`).

## Forms

```tsx
const SignIn = classify(z.object({ email: z.email(), password: z.string().min(8) }), { password: 'secret' });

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
- With cookie sessions, add the `csrf` middleware from `@tupik/middleware` as well.

## Navigation

`createPages({ viewTransitions: true, prefetch: 'hover' | 'eager' })` adds `@view-transition { navigation: auto }` and
speculation rules that prefetch same-origin links (`data-no-prefetch` opts a link out). No JavaScript; unsupported
browsers ignore them. Under a CSP, speculation rules need `script-src 'inline-speculation-rules'`.

## Static generation

```tsx
export default definePage({ access: 'public', prerender: true, component: About });
// dynamic: prerender: () => [{ slug: 'hello' }, { slug: 'world' }]
```

After `vite build`, the plugin imports the server bundle and writes each prerendered page to
`dist/client/<path>/index.html`. `withStatic` (and Workers Assets) serve it before the app. Only `access: 'public'`
pages can be prerendered. On by default for `target: 'node'`; set `tupikPages({ prerender: true })` for Workers when
the bundle also loads in Node. `prerenderPaths`, `renderStatic` and `fileOf` are exported for custom pipelines.

## Dev panel

With `dev: true` (or `overlay: true`), each page ends with a small panel: the access rule, who may post its form,
the props it received with their data class (`pii`, `health`, …) and the top-level fields the cut removed.

## Content collections (`@tupik/pages/content`)

```ts
export const posts = defineCollection({
  schema: classify(z.object({ title: z.string(), date: z.string(), reviewer: z.string() }), { reviewer: 'secret' }),
  files: import.meta.glob('./posts/*.md', { eager: true, query: '?raw', import: 'default' }),
});
posts.all(); // [{ slug, data, html }]; posts.get('hello')
```

Frontmatter is validated and cut to `schema` like page props (`secret` never leaves); every file is parsed once at
startup and a bad one fails with its name. `draft: true` entries are skipped unless `drafts: true`. `render` replaces
the small built-in Markdown renderer.

## Images (`@tupik/pages/image`)

```tsx
<Image src="/hero.jpg" alt="…" width={1200} height={600} widths={[480, 800, 1200]} loader={cloudflareImages()} priority />
```

`width` and `height` are required (no layout shift); lazy unless `priority`; `widths` + `loader` (`cloudflareImages`,
`queryLoader` or your own) write a `srcset`.

## Vite plugin

`tupikPages(options?)` → `Plugin[]`, imported from `@tupik/pages/vite`.

| Option | Default | Purpose |
| --- | --- | --- |
| `server` | `'src/server.ts'` | Server entry (default `{ fetch }`). |
| `client` | `'src/client.ts'` | Client entry (island hydration). |
| `outDir` | `'dist'` | Build output; client → `dist/client`, server → `dist/server/server.mjs`. |
| `target` | `'node'` | `'node'` or `'workers'` server build. |
| `prerender` | `target === 'node'` | Write the `prerender` pages to `dist/client` after the build. |

- **Dev:** `vite` serves pages through the server entry; assets `always: ['/@vite/client']`, `scripts: ['/src/client.ts']`
  (honoring `base`).
- **Build:** `vite build` builds the client (with `manifest.json`) then the server (one `server` entry);
  `virtual:tupik-pages/assets` resolves to real `scripts`/`styles` from the client manifest.
- **Virtual module:** `virtual:tupik-pages/assets` default-exports `PageAssets`. Types: `@tupik/pages/virtual`
  (`types: ["@tupik/pages/virtual", "vite/client"]`). `PageAssets { scripts?, always?, styles? }`.
- `PageAssets` can be passed manually to `createPages({ assets })`; tests can bypass Vite entirely.

## Deployment

### Node.js

```ts
import { serve } from '@tupik/node';
import { withStatic } from '@tupik/pages/node';
import app from './dist/server/server.mjs';

serve(withStatic(app, { dir: 'dist/client' /*, prefix? */ }), { port: 3000 });
```

`withStatic(app, { dir, prefix? })` serves files from `dir` (e.g. `dist/client`) and falls back to `app.fetch`.

### Cloudflare Workers

Build with `tupikPages({ target: 'workers' })`, then:

```jsonc
// wrangler.jsonc
{ "main": "dist/server/server.mjs", "assets": { "directory": "dist/client" } }
```

`src/server.ts` `export default { fetch }` is a Workers module; static assets are served by Workers Assets.

## Key API

| Export | Purpose |
| --- | --- |
| `createPages(options)` | Module of page routes plus `notFound`; `pages`, `root`, `assets`, `lang`, `title`, `document`, `dev`, `overlay`, `viewTransitions`, `prefetch`, `formLimit`, `origins`, `schemaConverter`. |
| `definePage(page)` / `isPage(v)` | Declare a page (`access` required; `load` requires `props`; optional `action`, `prerender`). |
| `defineLayout(C)` / `isLayout(v)` | Folder layout for `_layout.tsx`. |
| `notFound()` / `actionError(errors, status?)` | Render `_404`; reject a form post with messages. |
| `island(name, Component, options?)` | Mark an island (`hydrate` strategy); `ISLAND_TAG`, `serializeProps`. |
| `navigationHead(options)` | View transition and speculation rule tags. |
| `prerenderPaths` / `renderStatic` / `fileOf` / `fillPattern` | Static generation pieces. |
| `defineCollection` (`@tupik/pages/content`) | Markdown collections with a cut schema. |
| `Image`, `cloudflareImages`, `queryLoader` (`@tupik/pages/image`) | Images with fixed size and `srcset`. |
| `hydrateIslands(modules, root?)` (`@tupik/pages/client`) | Hydrate `<tupik-island>` elements; `islandNameOf`. |
| `renderPage(...)` / `defaultDocument` / `escapeHtml` | SSR a single page / HTML shell; `PageAssets`, `DocumentParts`. |
| `fileToPattern(file)` / `pageRoutes(files, root)` | Route mapping. |
| `tupikPages(options)` (`@tupik/pages/vite`) | Vite plugin; `virtual:tupik-pages/assets`. |
| `withStatic(app, { dir, prefix? })` (`@tupik/pages/node`) | Node static + app fallback. |
| `PageAssets`, `Page`, `PageProps`, `PageContext`, `LoaderResult`, … | Types. |

## Limits of the MVP

- **One form per page** (its `action`); no server actions, no API routes inside `pages`.
- **Preact** (not React); no streaming SSR/Suspense; whole-page `renderToString`.
- **No client-side router**: view transitions run between full page loads.
- **Islands are plain-JSON props**; no children, no shared state between islands, no partial island re-render.
- **Static pages carry no props**; data pages must declare `props` and a `load`.
- Auth is delegated to Tupik `access` + `createApp({ authenticate })`; no session handling is bundled.
- No `_app`/`_document` file conventions beyond `document`, no i18n routing; `Image` builds URLs, it does not resize files.
- Data-class **cutting** strips secrets from rendered props; `pii`/`health` are marked for auditing, not hidden.

## License

MIT
