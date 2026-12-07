# Minimal API

The smallest useful Tupik app on Node.js: a health check, a public catalog with validated input and a typed
error, and one route that needs a signed-in user.

![Public catalog, a typed 400 and bearer auth on /me](./docs/terminal.svg)

- `src/app.ts`: the app (exported for the tests and the CLIs).
- `src/server.ts`: starts it with `@tupik/node`.
- `test/app.test.ts`: requests through `createTestApp`, no socket.

```bash
pnpm start                                                   # http://127.0.0.1:3000
curl localhost:3000/books?author=Machado%20de%20Assis
curl localhost:3000/me -H 'authorization: Bearer demo-ana'
pnpm check                                                   # typecheck, tests, audit, fuzz, lint
```

Every route declares `access`: `'public'` for the catalog, `'authenticated'` for `/me`. Sign-in here is a fixed
bearer token per user to keep the example short; use `session()` (see `saas-workers-d1`) or `jwt()` from
`@tupik/middleware` in a real app.

## Audit

`0 errors, 1 warning, 3 notes`. The notes list the public routes. The warning, `id-without-owner` on
`GET /books/:id`, is expected: the catalog is public data with no owner. A route that reads a record of a user
declares `access: { owner }` instead (see `mcp-server` and `saas-workers-d1`).
