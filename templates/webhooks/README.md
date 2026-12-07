# webhooks

Signed GitHub and Stripe webhooks with delivery dedup, and an Idempotency-Key API route.

A complete Tupik app on Node.js, scaffolded from the `create-tupik --example webhooks` example
(the `examples/webhooks` folder of the Tupik repository).

```sh
npm install
npm run dev
```

Routes live in `src/app.ts`; `src/server.ts` serves the app on Node.js and `test/` exercises it
through `@tupik/testing` (no socket). Every route declares `access`.

`npm run check` runs the typecheck, the tests, `tupik audit` and the contract check against
`contract/baseline.json`. Rules for coding agents: `AGENTS.md`.

## Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/CodeHamper/tupikjs/tree/main/templates/webhooks&env=GITHUB_WEBHOOK_SECRET,STRIPE_WEBHOOK_SECRET,MERCHANT_KEY_HASH)

### Docker

```sh
docker build -t webhooks .
docker run --rm -p 3000:3000 -e GITHUB_WEBHOOK_SECRET=... -e STRIPE_WEBHOOK_SECRET=... -e MERCHANT_KEY_HASH=... webhooks
```

### Railway

Create a project from this repository and set the Root Directory to `templates/webhooks`. Railway uses the Dockerfile; no extra file is needed.

### Render

Create a Web Service from this repository, set the Root Directory to `templates/webhooks` and the runtime to Docker. `render.yaml` carries the service definition.

### Fly

Run `fly launch` inside `templates/webhooks`, then `fly deploy`. The generated `fly.toml` uses port 3000.
