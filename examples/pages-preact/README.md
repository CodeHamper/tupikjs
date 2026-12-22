# @tupik-examples/pages-preact

Preact SSR + islands pages on Tupik routes with [`@tupik/pages`](../../packages/pages): file routing, `access`, and
data-class cutting (secret fields never reach the HTML). The layout, cards, forms and alerts use the classes from
[`@tupik/ui`](../../packages/ui) and [`@tupik/ui-blocks`](../../packages/ui-blocks); one stylesheet, `src/design.css`, adds the
look of the example (backdrop, numbered route cards, framed panels) using only the `--tk-*` tokens.

![Home page: a hero, one numbered card per route with its access rule, and the Counter island in a framed panel](./docs/home.png)

| Signed-in profile | Server-side validation |
| --- | --- |
| ![Profile of Ana: the email carries a pii badge and a note says the password hash never reaches the HTML](./docs/user.png) | ![Contact form after a POST with invalid fields: each field shows its error](./docs/contact-errors.png) |

- `src/pages/index.tsx`: public page, route cards and the `Counter` island
- `src/pages/users/[id].tsx`: `access: 'authenticated'`, props schema with `classify` (`email` `pii`, `passwordHash` `secret`), 404 for unknown ids
- `src/pages/sign-in.tsx`: named `actions` that set and clear the demo cookie; a browser without a session is sent here
- `src/pages/docs/[...path].tsx`: public wildcard
- `src/pages/_layout.tsx`: shared `Layout` component (not a route)
- `src/islands/Counter.tsx`: `island('Counter', Counter)` with `preact/hooks` `useState`
- `src/site.ts`: `createSite(pages, assets)` factory: `createApp({ authenticate })` + `createPages`
- `src/app.ts`: `import.meta.glob('./pages/**/*.tsx', { eager: true })` + `virtual:tupik-pages/assets`
- `src/styles.ts`: imports `@tupik/ui/css` and `@tupik/ui-blocks/css`, then `src/design.css`
- `src/design.css`: the look of the example, in the `tk.components` layer so the utility classes still win
- `src/server.ts`: Vite server entry / Workers module: `export default { fetch }`
- `src/client.ts`: `hydrateIslands(import.meta.glob('./islands/*.tsx'))` after the stylesheets
- `src/node.ts`: Node production entry on port 3000

> **Demo only:** `authenticate` reads the `session=demo` cookie the sign-in page sets and returns `{ id: 'u1', name: 'Ana' }`. The user table
> is hardcoded. Replace both with a real session/user store before shipping.

## Run

```bash
pnpm install
pnpm dev          # vite → http://localhost:5173
```

Open `/users/1`: without a session it goes to `/sign-in`, where one button signs in as Ana. An API client gets a 401. Try `/docs/a/b` too.

## Build & start (Node)

```bash
pnpm build        # vite build → dist/client + dist/server/server.mjs
pnpm start        # node --import tsx src/node.ts (serves dist/client + app on :3000)
```

## Cloudflare Workers

Build with the Workers target and deploy the generated server with static assets:

```bash
npx vite build    # with tupikPages({ target: 'workers' }) in vite.config.ts
npx wrangler deploy --assets dist/client --main dist/server/server.mjs
```

`src/server.ts` is a plain Workers module (`export default { fetch }`); no Node-only APIs are used.

## Test

```bash
pnpm test         # vitest run (no Vite; pages imported directly)
pnpm typecheck    # tsc --noEmit
```
