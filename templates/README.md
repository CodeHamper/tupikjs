# Templates

Every folder is a standalone Tupik project generated from `create-tupik`. It uses the published npm packages, so it
installs and deploys without the monorepo workspace.

| Template | What it is | Runtime | Deploy |
| --- | --- | --- | --- |
| [`api-node`](./api-node) | A typed REST API on Node.js with a public route, an authenticated route and a route contract. | Node.js | Docker, Railway, Render, Fly, Vercel |
| [`api-bun`](./api-bun) | The typed Tupik API served by Bun, with the same routes and route contract. | Bun | Docker, Railway, Render, Fly |
| [`api-workers`](./api-workers) | A typed API on Cloudflare Workers with Wrangler configured for the deploy button. | Cloudflare Workers | Cloudflare |
| [`minimal`](./minimal) | The smallest useful Tupik app: a book catalog, typed errors and one authenticated route. | Node.js | Docker, Railway, Render, Fly, Vercel |
| [`webhooks`](./webhooks) | GitHub and Stripe webhook endpoints with signature checks, replay windows and delivery dedup. | Node.js | Docker, Railway, Render, Fly, Vercel |
| [`realtime`](./realtime) | Server-Sent Events with resume and a native WebSocket, consumed by a reconnecting client. | Node.js | Docker, Railway, Render, Fly |
| [`mcp-server`](./mcp-server) | Turns the route contract into MCP tools while access rules keep health data away from the model. | Node.js | Docker, Railway, Render, Fly, Vercel |
| [`site-landing`](./site-landing) | A Preact SSR landing page with islands, pricing, a sign-in form and an authenticated account page. | Cloudflare Workers | Cloudflare, Docker, Railway, Render, Fly |
| [`site-blog`](./site-blog) | A Preact SSR blog with a post list, post pages and secret fields cut before render. | Cloudflare Workers | Cloudflare, Docker, Railway, Render, Fly |
| [`site-docs`](./site-docs) | A Preact SSR docs site with sidebar navigation, a search palette, code blocks with a copy button and a feedback island. [Live preview](https://tupik-site-docs.codehamper.workers.dev) | Cloudflare Workers | Cloudflare, Docker, Railway, Render, Fly |
| [`site-dashboard`](./site-dashboard) | A Preact SSR app dashboard with stats, charts, tables, date filters, a command palette, a board, an inbox and settings, built with Tupik UI. | Cloudflare Workers | Cloudflare, Docker, Railway, Render, Fly |

Each folder also has `template.json` with the metadata read by the marketplace page.

The templates with a Dockerfile that runs npm also commit `package-lock.json`, so the image installs with `npm ci`.

Regenerate with `pnpm templates:sync` (it keeps the lockfiles) and refresh the lockfiles with
`pnpm templates:lockfiles`; `pnpm templates:check` fails when a generated file or a lockfile is out of date.
