# api-workers

A [Tupik](https://tupik.org) app for Cloudflare Workers (template `workers`).

```sh
npm install
npm run dev
```

Then open http://localhost:8787/hello/tupik.

Routes live in `src/app.ts`, built with `createModule()` and mounted with `createApp().register()`;
`src/index.ts` serves the app on Cloudflare Workers.
Every route declares `access` (`'public'`, `'authenticated'` or a policy); a route without it does not compile.

`npm run audit` checks the routes (public routes, personal data, writes without rate limit, ids without an owner rule);
`npm run data-map` writes the personal data map to `docs/data-map.md`;
`npm run contract` diffs the route contract against `contract/baseline.json`. `npm run check` runs the typecheck,
the contract check and the audit. Rules for coding agents: `AGENTS.md`.

## Deploy

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/CodeHamper/tupikjs/tree/main/templates/api-workers)
