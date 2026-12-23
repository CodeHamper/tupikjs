# RFC: `needs` per route

Status: proposal, not implemented. Written against `ac324a1` (core 1.12.1).

## Problem

`ctx.deps` gives every handler every service of the app. Reading a route does not say what it touches, so neither a
reviewer nor `tupik audit` can answer "which routes can send e-mail?" or "did this change give the public search route
the billing client?".

## Proposal

An optional list of service names on the route:

```ts
.get('/:id', {
  access: { owner: (ctx) => ctx.deps.db.ownerOf(ctx.params.id) },
  needs: ['db'],                                  // ctx.deps in the handler is Pick<Deps, 'db'>
  handler: (ctx) => ctx.deps.db.find(ctx.params.id),
})
```

- **Types.** With `needs`, `ctx.deps` in the handler is `Pick<TDeps, TNeeds[number]>`: a service that is not in the list
  is a compile error, and so is a name that `TDeps` does not have. Without `needs`, nothing changes.
- **Run time.** The handler gets an object with only those services. A declared service that `createApp({ services })`
  does not have fails when the route is registered, not at the first request.
- **Metadata.** `RouteMeta.needs?: readonly string[]`. `tupik audit` and `tupik routes` can print it, and the contract
  snapshot can record it. A new need is a `warning` for the reviewer; clients never see it, so it is never `breaking`.
- **Scope.** Only the handler. `access` rules, middleware and hooks belong to the app and keep every service.

It is a statement that can be checked, not a sandbox: a handler can still `import` a client, call `fetch` or use a
service captured from the module scope. The documentation has to say so.

## What was measured

Three versions of the run time part were built into the core and measured with `pnpm size:core`. The limit is 18,600
bytes and the core takes 18,575, so there are 25 to spare.

| Version | Core, gzip | Change | Within the limit |
| --- | --- | --- | --- |
| Restricted `deps`, restored after the handler, error for a missing service | 18,746 B | +171 B | no |
| Restricted `deps` only | 18,669 B | +94 B | no |
| `RouteMeta.needs` only, no change to `ctx.deps` | 18,594 B | +19 B | yes, with 6 B left |

## Why it is not in this release

1. **Size.** The versions that keep the run time promise do not fit, and the limit does not go up for this. The one that
   fits only restricts types: `as` or `any` would reach the other services, and the metadata would claim otherwise.
2. **Restoring `deps`.** `ctx` is one object for the whole request, and it has private fields, so the handler cannot get
   a copy through `Object.create`. `deps` has to be swapped before the handler and put back after it: middleware that
   continues after `next()` and `onSend` hooks read `ctx.deps` too. Putting it back needs a `finally`, which makes a
   synchronous handler of that route asynchronous. A stream that reads `ctx.deps` later sees every service again.
3. **Types.** Each verb of the module builder and `route()` would take one more type parameter. The cost on large apps
   (`pnpm bench:types`) was not measured. A type argument in the middle of the list would break code that passes them
   by hand, so it has to be the last one, with a default.

## Alternatives

- **A helper outside the core.** `packages/core/src/__tests__/needs-prototype.test.ts` does it on the public API: a
  function that returns `{ tags: ['needs:db'], handler }`. The restriction, the types and the metadata (through `tags`)
  work today, at no cost to the core. The caller names the service type once and loses the inference of `ctx.params`
  and `ctx.body` from the route options.
- **A lint rule** that compares `ctx.deps.<name>` in a handler with the tags. No run time cost and no guarantee when
  `ctx` is passed to another function.
- **One module per set of services**, with `createModule<Pick<Deps, 'db'>>(...)`. Types only, available today.

## Accepting it later

All of these, in one change:

1. `pnpm size:core` passes with the current limit: about 150 B have to come out of the core first.
2. An undeclared service fails in `tsc` and is absent at run time; a missing one fails at registration.
3. A route without `needs` runs the same code as today, and `pnpm bench:parity` stays within its limits.
4. `pnpm bench:types` shows no significant change on the existing shapes.
5. Two real apps used the helper first and kept it.
