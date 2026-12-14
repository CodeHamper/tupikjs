# Access rules

Every route has exactly one access rule: its own `access` option, or the module default set with
`createModule(prefix, { access })` or `.access(rule)` (which covers the routes declared after it). There is
no implicit public route: without a rule the route is a type error and `register` throws with a message
that names the route and the fix.

## The forms

| Rule | Who passes | `ctx.principal` | Denial |
| --- | --- | --- | --- |
| `'public'` | everyone; `authenticate` does not run | `null` | none |
| `'authenticated'` | a principal from `authenticate` | the principal | 401 |
| `(ctx) => boolean \| Response` (policy) | a principal for whom the policy returns `true` | the principal | 401, then 403 (or the returned `Response`) |
| `{ check, owner, ownerMismatch }` | a principal, then `check`, then `owner` | the principal | 401, 403, then 404 |
| `{ auth: 'optional', check? }` | everyone; the principal is resolved when present | principal or `null` | 403 from `check` |

`owner` returns the owner id of the requested record. `undefined`/`null` means "no such record" (404). An id
different from the principal id answers 404 by default, so the existence of someone else's record is not
revealed; `ownerMismatch: 403` changes that. The principal id is `principal.id`, or what
`createApp({ principalId })` returns. `owner` cannot be combined with `auth: 'optional'`.

Access runs after the middleware, so a session or JWT middleware can prepare what `authenticate` reads, and
CORS, logging and rate limiting see the 401/403 responses. Validation runs before access: an invalid request
gets its 400 before the 401.

## The principal

```ts compile
import { createApp, createModule } from '@tupik/core';

interface User {
  id: string;
  role: 'member' | 'admin';
}

// Declared once: every module types ctx.principal with it.
declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

const users = new Map<string, User>([['token-ana', { id: 'ana', role: 'admin' }]]);

const admin = createModule('/admin', { access: (ctx) => ctx.principal.role === 'admin' })
  .get('/stats', { handler: () => ({ users: users.size }) })
  // A route's own rule wins over the module default.
  .get('/ping', { access: 'authenticated', handler: (ctx) => ({ pong: ctx.principal.id }) });

export const app = createApp({
  // Return the principal or null; never throw for a missing or bad credential.
  authenticate: (ctx) => {
    const token = ctx.req.headers.get('authorization')?.replace(/^Bearer /, '');
    return token === undefined ? null : users.get(token) ?? null;
  },
}).register(admin);
```

## Owner checks (BOLA)

Reading or changing a record by id without checking who owns it is the first item of the OWASP API Top 10.
Three correct shapes:

```ts compile
import { createApp, createModule } from '@tupik/core';
import * as s from '@tupik/schema/builders';

interface User { id: string }
declare module '@tupik/core' {
  interface TupikRegister { principal: User }
}

interface Doc { id: string; ownerId: string; title: string }
const docs = new Map<string, Doc>();
const Params = s.object({ id: s.string({ min: 1, max: 64 }) });

const documents = createModule('/docs')
  // 1. owner rule: 404 for anyone but the owner, before the handler runs.
  .get('/:id', {
    access: { owner: (ctx) => docs.get(ctx.params.id)?.ownerId },
    schema: { params: Params },
    handler: (ctx) => docs.get(ctx.params.id), // a missing record already got 404 from owner
  })
  // 2. list scoped by the principal: there is no id to check.
  .get('/', {
    access: 'authenticated',
    handler: (ctx) => [...docs.values()].filter((doc) => doc.ownerId === ctx.principal.id),
  })
  // 3. owner rule as the module default for every route below.
  .access({ owner: (ctx) => docs.get(String(ctx.params['id']))?.ownerId })
  .delete('/:id', {
    schema: { params: Params },
    handler: (ctx) => {
      docs.delete(ctx.params.id);
      return new Response(null, { status: 204 });
    },
  });

export const app = createApp({ authenticate: (): User | null => null }).register(documents);
```

The owner rule may be `async` (a database lookup). When the handler needs the same row, read it again or keep
it in `ctx.rawStore`; do not skip the rule to save a query.

## Optional auth

```ts compile
import { createApp, createModule } from '@tupik/core';

interface User { id: string }
declare module '@tupik/core' {
  interface TupikRegister { principal: User }
}

const feed = createModule('/feed').get('/', {
  access: { auth: 'optional' },
  // ctx.principal is User | null here.
  handler: (ctx) => ({ personalized: ctx.principal !== null }),
});

export const app = createApp({ authenticate: (): User | null => null }).register(feed);
```

## Choosing a rule

- Anyone may call it and it touches no user data: `'public'` (health, sign-in, sign-up, public catalog, a webhook
  whose signature is checked by `webhookSignature`).
- Any signed-in user, no record id: `'authenticated'`.
- A record that belongs to a user: `{ owner }`.
- A role, a plan, a tenant membership: a policy, or `{ check, owner }` for both.
- Behind `tenant()`: the tenant is already verified; still filter every query by the tenant id.
