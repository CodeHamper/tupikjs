# api-bun

A [Tupik](https://tupik.org) app for Bun (template `bun`).

```sh
bun install
bun run src/index.ts
```

Then open http://localhost:3000/hello/tupik.

Routes live in `src/app.ts`, built with `createModule()` and mounted with `createApp().register()`;
`src/index.ts` serves the app on Bun.
Every route declares `access` (`'public'`, `'authenticated'` or a policy); a route without it does not compile.

`npm run audit` checks the routes (public routes, personal data, writes without rate limit, ids without an owner rule);
`npm run data-map` writes the personal data map to `docs/data-map.md`;
`npm run contract` diffs the route contract against `contract/baseline.json`. `npm run check` runs the typecheck,
the contract check and the audit. Rules for coding agents: `AGENTS.md`.

## Deploy

### Docker

```sh
docker build -t api-bun .
docker run --rm -p 3000:3000 api-bun
```

### Railway

Create a project from this repository and set the Root Directory to `templates/api-bun`. Railway uses the Dockerfile; no extra file is needed.

### Render

Create a Web Service from this repository, set the Root Directory to `templates/api-bun` and the runtime to Docker. `render.yaml` carries the service definition.

### Fly

Run `fly launch` inside `templates/api-bun`, then `fly deploy`. The generated `fly.toml` uses port 3000.
