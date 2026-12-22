# Tupik examples

Each folder is a small, complete app and a private package of this workspace. Every API example has the same
`check` script, run in CI on Node 22 and 24: typecheck, tests, `tupik audit` (0 errors), `tupik fuzz --seed 1`
(0 failures) and `tupik-lint`.

| Example | Runtime | Shows |
| --- | --- | --- |
| [`minimal`](./minimal) | Node.js | Public routes, one authenticated route, a typed error |
| [`saas-workers-d1`](./saas-workers-d1) | Cloudflare Workers + D1 | Session, CSRF, tenant, owner (BOLA), data classes, Argon2id, Durable Object rate limit, OpenAPI, typed client, data subject requests |
| [`webhooks`](./webhooks) | Node.js | GitHub and Stripe signatures, replay window, delivery dedup, `Idempotency-Key` |
| [`realtime`](./realtime) | Node.js | SSE with `Last-Event-ID` resume and WebSocket, both with client reconnection |
| [`hono-mount`](./hono-mount) | Node.js (any Hono runtime) | A Tupik module inside an existing Hono app, fallthrough to Hono |
| [`mcp-server`](./mcp-server) | Node.js | Routes as MCP tools: access applies, `pii` and `health` never reach the model |
| [`pages-preact`](./pages-preact) | Node.js or Workers (Vite) | Server-rendered pages with `@tupik/pages`: file routes, `access`, `secret` fields cut before render, a form action, an island, styled with `@tupik/ui` |

Outside the workspace, with its own lockfile and instructions:

| Example | Runtime | Shows |
| --- | --- | --- |
| [`ui-native-demo`](./ui-native-demo) | Expo (iOS, Android, web) | `@tupik/ui-native`: catalog, form validated by the same Standard Schema as the API, sheet, search, themes |

```bash
pnpm install
pnpm exec turbo run build --filter="./packages/*"   # the examples import the built packages
pnpm --filter "./examples/*" check                 # or: cd examples/minimal && pnpm check
```

Regenerate the terminal prints with `pnpm --dir examples/minimal exec tsx ../scripts/shots.ts`; it writes `docs/terminal.svg` in each example.

The audit and fuzz scripts load TypeScript through `tsx`
(`node --import tsx node_modules/@tupik/openapi/bin/tupik.mjs audit ./src/app.ts`). In your own project, run them
against the built JavaScript instead: `npx tupik audit ./dist/app.js`.
