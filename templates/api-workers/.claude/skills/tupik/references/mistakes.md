# Common mistakes and their fixes

Each block shows the wrong code (marked `wrong`) next to the fix. Where Tupik rejects the wrong code at
compile time, the block carries `@ts-expect-error`, which proves the type error exists.

Every TypeScript block carries an info-string marker: `ts compile` blocks are type-checked by
`skills/__tests__/examples.test.ts` and must compile against the workspace sources (a complete block
with a type error fails the suite); `ts fragment` blocks are intentionally incomplete — they need the
surrounding app, a database or a placeholder — and are excluded from compilation explicitly. The docs
guides use the same convention for their source files in `apps/docs/src/data/snippets/`: a `.ts` file is
a complete snippet and compiles in that test, a `.fragment.ts` file is a marked fragment.

## Missing access

```ts compile
import { createModule } from '@tupik/core';

createModule('/reports')
  // wrong: no access rule. Type error, and register() throws "GET /reports has no access rule".
  // @ts-expect-error access is required
  .get('/', { handler: () => [] });

// fix: say who may call it.
createModule('/reports').get('/', { access: 'authenticated', handler: () => [] });
```

## Public to silence a 401

```ts compile
import { createApp, createModule } from '@tupik/core';
import * as s from '@tupik/schema/builders';

interface User { id: string }
declare module '@tupik/core' {
  interface TupikRegister { principal: User }
}

const invoices = new Map<string, { id: string; ownerId: string; total: number }>();
const schema = { params: s.object({ id: s.string({ max: 64 }) }) };

// wrong: compiles and runs, and anyone on the internet reads every invoice. tupik audit lists it as public.
const leaky = createModule('/invoices').get('/:id', { access: 'public', schema, handler: (ctx) => invoices.get(ctx.params.id) });

// fix: the owner of the invoice, nobody else (404 for others).
const safe = createModule('/invoices').get('/:id', {
  access: { owner: (ctx) => invoices.get(ctx.params.id)?.ownerId },
  schema,
  handler: (ctx) => invoices.get(ctx.params.id),
});

export const apps = [leaky, safe].map((module) => createApp({ authenticate: (): User | null => null }).register(module));
```

When a test gets 401, fix the credentials of the test (`principals` in `generateAccessTests`/`fuzz`), not the rule.

## Authenticated is not authorized

```ts compile
import { createModule } from '@tupik/core';
import * as s from '@tupik/schema/builders';

interface User { id: string }
declare module '@tupik/core' {
  interface TupikRegister { principal: User }
}

const schema = { params: s.object({ id: s.string({ max: 64 }) }) };
const files = new Map<string, { ownerId: string; name: string }>();

// wrong: any signed-in user reads any file by changing the id (BOLA). tupik audit: id-without-owner;
// tupik-lint: no-unscoped-lookup; tupik fuzz: cross-access with --foreign-ids.
export const wrong = createModule('/files').get('/:id', { access: 'authenticated', schema, handler: (ctx) => files.get(ctx.params.id) });

// fix
export const fixed = createModule('/files').get('/:id', {
  access: { owner: (ctx) => files.get(ctx.params.id)?.ownerId },
  schema,
  handler: (ctx) => files.get(ctx.params.id),
});
```

## Middleware after the routes

```ts compile
import { createModule } from '@tupik/core';
import { rateLimit } from '@tupik/middleware';

const limit = rateLimit({ windowMs: 60_000, limit: 10, trust: 'cloudflare' });

// wrong: POST /comments was declared before .use, so it is not rate limited (audit: write-without-rate-limit).
export const wrong = createModule('/comments').post('/', { access: 'authenticated', handler: () => ({}) }).use(limit);

// fix: .use first.
export const fixed = createModule('/comments').use(limit).post('/', { access: 'authenticated', handler: () => ({}) });
```

## Hand-made errors and unvalidated input

```ts compile
import { createModule, defineErrors } from '@tupik/core';
import * as s from '@tupik/schema/builders';

const Errors = defineErrors({ EMAIL_TAKEN: { status: 409, title: 'E-mail already registered' } });
const taken = new Set<string>();

// wrong: body read by hand (no validation, no 400, no OpenAPI) and an ad hoc error shape the client cannot type.
export const wrong = createModule('/sign-up').post('/', {
  access: 'public',
  handler: async (ctx) => {
    const body = (await ctx.req.json()) as { email: string };
    if (taken.has(body.email)) return ctx.status(409).json({ error: 'taken' });
    return ctx.status(201).json({ ok: true });
  },
});

// fix: schema for the body, catalog for the error.
export const fixed = createModule('/sign-up').post('/', {
  access: 'public',
  schema: { body: s.object({ email: s.string({ format: 'email', max: 254 }), password: s.string({ min: 12, max: 256 }) }) },
  errors: [Errors.EMAIL_TAKEN],
  handler: (ctx) => {
    if (taken.has(ctx.body.email)) return ctx.fail('EMAIL_TAKEN');
    return ctx.status(201).json({ ok: true });
  },
});
```

`ctx.fail` only accepts the declared codes:

```ts compile
import { createModule, defineErrors } from '@tupik/core';

const Errors = defineErrors({ OUT_OF_STOCK: { status: 409, title: 'Out of stock' } });

createModule('/cart').post('/', {
  access: 'authenticated',
  errors: [Errors.OUT_OF_STOCK],
  // @ts-expect-error 'SOLD_OUT' is not in the route errors
  handler: (ctx) => ctx.fail('SOLD_OUT'),
});
```

## Rate limit without a trusted key

```ts compile
import { rateLimit } from '@tupik/middleware';

// wrong: no trust and no keyGenerator. Type-valid, but the factory throws at startup.
export const wrong = () => rateLimit({ windowMs: 60_000, limit: 100 });

// fix: the header of the proxy you really run behind, or your own key.
export const onWorkers = rateLimit({ windowMs: 60_000, limit: 100, trust: 'cloudflare' });
export const perUser = rateLimit({
  windowMs: 60_000,
  limit: 100,
  keyGenerator: (ctx) => ctx.req.headers.get('x-api-key-id') ?? undefined,
});
```

## Secrets, logs and passwords

```ts compile
import { defineEnv, secret } from '@tupik/env';
import { createLogger } from '@tupik/infra';
import { hashPassword, verifyPassword } from '@tupik/password';

// wrong: a literal secret (tupik-lint: no-hardcoded-secret), a fast hash, a log line with the request body.
// const JWT_SECRET = 'sk_live_...';
// const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(password));
// console.log('sign-in', ctx.body);

// fix: secrets from the validated env, Argon2id, and an allow-list in a redacting logger.
const env = defineEnv({ JWT_SECRET: secret({ minLength: 32 }) }).parse();
const log = createLogger({ base: { service: 'api' } });

export async function register(email: string, password: string): Promise<string> {
  const phc = await hashPassword(password);
  log.info('account created', { domain: email.split('@')[1] });
  return phc;
}

export const check = (phc: string, password: string) => verifyPassword(phc, password);
export const secretLength = env.JWT_SECRET.length;
```

## Returning the row

```ts compile
import { classify, createModule } from '@tupik/core';
import * as s from '@tupik/schema/builders';

interface User { id: string }
declare module '@tupik/core' {
  interface TupikRegister { principal: User }
}

interface UserRow { id: string; name: string; email: string; passwordHash: string; resetToken: string | null }
const rows = new Map<string, UserRow>();

// wrong: every column leaves, including the ones added next year (tupik-lint: no-raw-row-response).
export const wrong = createModule('/me').get('/', { access: 'authenticated', handler: (ctx) => rows.get(ctx.principal.id) });

// fix: a response schema; undeclared fields are cut and classified fields are tracked.
const Me = classify(s.object({ id: s.string(), name: s.string(), email: s.string() }), { name: 'pii', email: 'pii' });
export const fixed = createModule('/me').get('/', {
  access: 'authenticated',
  schema: { response: { 200: Me } },
  handler: (ctx) => rows.get(ctx.principal.id),
});
```
