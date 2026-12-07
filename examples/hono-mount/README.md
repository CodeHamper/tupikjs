# Tupik inside Hono

Move an existing Hono API to Tupik one route at a time. `src/app.ts` keeps the legacy Hono app, mounts a Tupik
module with `@tupik/hono`, and leaves the routes not migrated yet on Hono.

![A Tupik invoice inside Hono, a 404 for another owner and a legacy route](./docs/terminal.svg)

- `hono.route('/api', toHono(app, { fallthrough: true }))`: Tupik answers the paths it has; any other path falls
  through to the next Hono handler (`GET /api/reports` here).
- The legacy Hono auth middleware sets `c.var.user`; `honoAuthenticate` turns it into the Tupik principal, so
  `access` works without a second sign-in.
- The migrated `GET /api/invoices/:id` uses `access: { owner }`: someone else's invoice answers 404.
- Hono middleware declared before the mount runs for Tupik routes too (the `x-served-by` header).

```bash
pnpm start                                         # @hono/node-server on http://127.0.0.1:3000
curl localhost:3000/api/invoices/inv-1 -H 'authorization: Bearer demo-ana'
curl localhost:3000/api/reports
pnpm check
```

The same `hono` export runs on Cloudflare Workers, Bun or Deno. The module exports the Tupik app as `app` too, so
`tupik audit` and `tupik fuzz` check the migrated routes. Audit: `1 route: no findings`.
