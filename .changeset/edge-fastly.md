---
'@tupik/edge': patch
---

Fastly Compute verified: a real smoke test (`pnpm --filter @tupik/edge smoke:fastly`) compiles a Tupik app with
`@fastly/js-compute` 4.3.0 and serves it on Viceroy 0.23.0 through `fastly compute serve` (public and authenticated
routes, 401, 404, 405, a validated JSON body and malformed JSON). The README documents the wiring:
`addEventListener('fetch', (event) => event.respondWith(handler(event.request, undefined, event)))`, with
`ctx.runtime.env` undefined and the `FetchEvent` as `ctx.runtime.executionCtx`.
