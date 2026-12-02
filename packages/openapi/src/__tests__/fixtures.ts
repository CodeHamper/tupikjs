import { classify, createApp, createModule, defineErrors } from '@tupik/core';
import type { MiddlewareHandler, StandardSchemaV1 } from '@tupik/core';

export type JsonSchemaCarrier = StandardSchemaV1 & { jsonSchema?: Record<string, unknown> };

/** Identity Standard Schema, optionally carrying a JSON Schema. */
export function fakeSchema(jsonSchema?: Record<string, unknown>, vendor = 'test'): JsonSchemaCarrier {
  return typedSchema<unknown>(jsonSchema, vendor);
}

/** Identity schema typed as `T` (so `classify` paths type-check). */
export function typedSchema<T>(jsonSchema?: Record<string, unknown>, vendor = 'test'): StandardSchemaV1<unknown, T> & { jsonSchema?: Record<string, unknown> } {
  const base = { '~standard': { version: 1 as const, vendor, validate: (value: unknown) => ({ value: value as T }) } };
  return jsonSchema === undefined ? base : { ...base, jsonSchema };
}

interface User {
  id: string;
  email: string;
  profile?: { diagnosis: string };
  tokens?: { value: string }[];
}

export const errors = defineErrors({
  EMAIL_TAKEN: { status: 409, title: 'E-mail already registered' },
  QUOTA: { status: 429, title: 'Quota exceeded' },
  BAD_STATE: { status: 409, title: 'Invalid state' },
});

export const userSchema = classify(
  typedSchema<User>({
    type: 'object',
    properties: {
      id: { type: 'string' },
      email: { type: 'string' },
      profile: { type: 'object', properties: { diagnosis: { type: 'string' } } },
      tokens: { type: 'array', items: { type: 'object', properties: { value: { type: 'string' } } } },
    },
    required: ['id', 'email'],
  }),
  { email: 'pii', 'profile.diagnosis': 'health', 'tokens.value': 'secret' },
);

export const signupSchema = classify(
  typedSchema<{ email: string; password: string }>({ type: 'object', properties: { email: { type: 'string' }, password: { type: 'string' } }, required: ['email', 'password'] }),
  { email: 'pii', password: 'secret' },
);

const rateLimited: MiddlewareHandler<Record<string, unknown>> = Object.assign(
  async (_ctx: unknown, next: () => Promise<Response | void>) => next(),
  { meta: { tags: ['rate-limited'] } },
);

/** One route per access kind, plus classified data, an error catalog and a rate-limited write. */
export function secureApp() {
  const accounts = createModule('/accounts')
    .use(rateLimited)
    .post('/', {
      access: 'public',
      schema: { body: signupSchema, response: { 201: userSchema } },
      errors: [errors.EMAIL_TAKEN, errors.QUOTA],
      handler: (ctx) => ctx.status(201).json({ id: '1', email: 'a@b.c' }),
    });
  const notes = createModule('/notes')
    .get('/', { access: 'authenticated', handler: () => [] })
    .get('/:id', {
      access: { owner: (ctx) => (ctx.params.id === 'n1' ? 'u1' : ctx.params.id === 'n2' ? 'u2' : undefined) },
      schema: { response: { 200: userSchema } },
      errors: [errors.BAD_STATE],
      handler: (ctx) => ({ id: ctx.params.id, email: 'x@y.z' }),
    })
    .delete('/:id', { access: (ctx) => ctx.principal !== null, handler: () => new Response(null, { status: 204 }) })
    .put('/:noteId/pin', { access: 'authenticated', handler: () => ({ pinned: true }) });
  const feed = createModule('/feed').get('/', { access: { auth: 'optional' }, handler: () => [] });
  return createApp({
    authenticate: (ctx) => {
      const user = ctx.req.headers.get('x-user');
      return user === null ? null : { id: user };
    },
  }).register(accounts, notes, feed);
}
