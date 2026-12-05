# @tupik-examples/pages-preact

Preact SSR + islands pages on Tupik routes with [`@tupik/pages`](../../packages/pages): file routing, `access`, and
data-class cutting (secret fields never reach the HTML).

- `src/pages/index.tsx` — public page, link list, uses the `Counter` island
- `src/pages/users/[id].tsx` — `access: 'authenticated'`, props schema with `classify` (`email` `pii`, `passwordHash` `secret`), 404 for unknown ids
- `src/pages/docs/[...path].tsx` — public wildcard
- `src/pages/_layout.tsx` — shared `Layout` component (not a route)
- `src/islands/Counter.tsx` — `island('Counter', Counter)` with `preact/hooks` `useState`
- `src/site.ts` — `createSite(pages, assets)` factory: `createApp({ authenticate })` + `createPages`
- `src/app.ts` — `import.meta.glob('./pages/**/*.tsx', { eager: true })` + `virtual:tupik-pages/assets`
- `src/server.ts` — Vite server entry / Workers module: `export default { fetch }`
- `src/client.ts` — `hydrateIslands(import.meta.glob('./islands/*.tsx'))`
- `src/node.ts` — Node production entry on port 3000

> **Demo only:** `authenticate` reads a `session=demo` cookie and returns `{ id: 'u1', name: 'Ana' }`. The user table
> is hardcoded. Replace both with a real session/user store before shipping.

## Run

```bash
pnpm install
pnpm dev          # vite → http://localhost:5173
```

Try `/users/1` with and without a `session=demo` cookie, and `/docs/a/b`.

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
