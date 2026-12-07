# realtime

Server-Sent Events with Last-Event-ID resume and native WebSocket on Node.js, consumed by the reconnecting Tupik client.

A complete Tupik app on Node.js, scaffolded from the `create-tupik --example realtime` example
(the `examples/realtime` folder of the Tupik repository).

```sh
npm install
npm run dev
```

Routes live in `src/app.ts`; `src/server.ts` serves the app on Node.js and `test/` exercises it
through `@tupik/testing` (no socket). Every route declares `access`.

`npm run check` runs the typecheck, the tests, `tupik audit` and the contract check against
`contract/baseline.json`. Rules for coding agents: `AGENTS.md`.

## Deploy

### Docker

```sh
docker build -t realtime .
docker run --rm -p 3000:3000 realtime
```

### Railway

Create a project from this repository and set the Root Directory to `templates/realtime`. Railway uses the Dockerfile; no extra file is needed.

### Render

Create a Web Service from this repository, set the Root Directory to `templates/realtime` and the runtime to Docker. `render.yaml` carries the service definition.

### Fly

Run `fly launch` inside `templates/realtime`, then `fly deploy`. The generated `fly.toml` uses port 3000.
