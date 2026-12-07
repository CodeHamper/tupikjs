# mcp-server

MCP server from the route contract: tagged routes become tools, access applies and health data never reaches the model.

A complete Tupik app on Node.js, scaffolded from the `create-tupik --example mcp-server` example
(the `examples/mcp-server` folder of the Tupik repository).

```sh
npm install
npm run dev
```

Routes live in `src/app.ts`; `src/server.ts` serves the app on Node.js and `test/` exercises it
through `@tupik/testing` (no socket). Every route declares `access`.

`npm run check` runs the typecheck, the tests, `tupik audit` and the contract check against
`contract/baseline.json`. Rules for coding agents: `AGENTS.md`.

## Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/CodeHamper/tupikjs/tree/main/templates/mcp-server)

### Docker

```sh
docker build -t mcp-server .
docker run --rm -p 3000:3000 mcp-server
```

### Railway

Create a project from this repository and set the Root Directory to `templates/mcp-server`. Railway uses the Dockerfile; no extra file is needed.

### Render

Create a Web Service from this repository, set the Root Directory to `templates/mcp-server` and the runtime to Docker. `render.yaml` carries the service definition.

### Fly

Run `fly launch` inside `templates/mcp-server`, then `fly deploy`. The generated `fly.toml` uses port 3000.
