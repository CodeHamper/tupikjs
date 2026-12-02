import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { createTypedClient } from '../index.js';
import type { ClientResult } from '../index.js';

/** Compile-time assertion: the argument must be assignable to `T`. */
function assertType<T>(value: T): T {
  return value;
}

/** Exact type equality, resolved at compile time. */
type Equals<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

interface User {
  id: string;
  name: string;
}

/**
 * Standard-Schema-like object whose only type-level information is
 * `~standard.types` (as Zod/Valibot/ArkType expose it). Its `validate` is
 * untyped on purpose: the output type must come from `types.output`.
 */
interface UserSchema extends StandardSchemaV1 {
  readonly '~standard': StandardSchemaV1['~standard'] & {
    readonly types?: { readonly input: User; readonly output: User };
  };
}

const userSchema: UserSchema = {
  '~standard': { version: 1, vendor: 'contract-test', validate: (value: unknown) => ({ value }) },
};

// The handler returns a raw `Response`, whose body is opaque (`unknown`): the
// client `data` type can therefore only come from `schema.response[201]`.
const users = createModule('/users').access('public').post('/', {
  schema: { response: { 201: userSchema } },
  handler: (ctx) => ctx.status(201).json({ id: '1', name: 'Ana' }),
});
const app = createApp().register(users);

type CreateUserResult = Awaited<ReturnType<ReturnType<typeof createTypedClient<typeof app>>['post']>>;
type CreateUserData = Extract<CreateUserResult, { ok: true }>['data'];

describe('contract typing — client output derives from schema.response', () => {
  it('resolves data to the response schema output, not unknown', async () => {
    const client = createTypedClient<typeof app>({
      baseUrl: 'http://api',
      fetch: (async (input: RequestInfo | URL, init?: RequestInit) =>
        app.fetch(input instanceof Request ? input : new Request(String(input), init))) as typeof fetch,
    });

    const result = await client.post('/users');
    assertType<ClientResult<User>>(result);
    const exact: Equals<CreateUserData, User> = true;
    // @ts-expect-error data must not collapse to `unknown`
    const opaque: Equals<CreateUserData, unknown> = true;
    expect([exact, opaque]).toEqual([true, true]);

    if (result.ok) {
      const name: string = result.data.name;
      // @ts-expect-error `email` is not declared by the response schema
      void result.data.email;
      expect(name).toBe('Ana');
    }
    expect(result.response?.status).toBe(201);
  });
});
