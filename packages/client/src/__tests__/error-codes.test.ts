import { describe, expect, it } from 'vitest';
import { createApp, createModule, defineErrors } from '@tupik/core';
import { createClient, createTypedClient } from '../index.js';
import type { AccessProblemCode, ClientResult, RouteErrorCode } from '../index.js';

type Equals<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

const errors = defineErrors({
  EMAIL_TAKEN: { status: 409, title: 'E-mail already registered' },
  QUOTA: { status: 429, title: 'Quota exceeded' },
});

const users = createModule<Record<string, unknown>, '/users'>('/users')
  .post('/', {
    access: 'public',
    errors: [errors.EMAIL_TAKEN, errors.QUOTA],
    handler: (ctx) => ctx.fail('EMAIL_TAKEN', 'ana@example.com is taken'),
  })
  .get('/', { access: 'public', handler: () => [] });
const app = createApp().register(users);

function client() {
  return createTypedClient<typeof app>({
    baseUrl: 'http://api',
    fetch: (async (input: RequestInfo | URL, init?: RequestInit) =>
      app.fetch(input instanceof Request ? input : new Request(String(input), init))) as typeof fetch,
  });
}

type PostResult = Awaited<ReturnType<ReturnType<typeof client>['post']>>;
type PostProblem = Extract<PostResult, { kind: 'problem' }>['error'];
type GetProblem = Extract<Awaited<ReturnType<ReturnType<typeof client>['get']>>, { kind: 'problem' }>['error'];

describe('typed client — error codes from the route catalog', () => {
  it('types error.code as the declared codes plus the access denials', async () => {
    const declared: Equals<NonNullable<PostProblem['code']>, 'EMAIL_TAKEN' | 'QUOTA' | AccessProblemCode> = true;
    const none: Equals<NonNullable<GetProblem['code']>, AccessProblemCode> = true;
    const routeCodes: Equals<RouteErrorCode<{ errors: (typeof errors)['QUOTA'] }>, 'QUOTA'> = true;
    expect([declared, none, routeCodes]).toEqual([true, true, true]);

    const result = await client().post('/users');
    expect(result.ok).toBe(false);
    if (!result.ok && result.kind === 'problem') {
      const code = result.error.code;
      if (code === 'EMAIL_TAKEN') expect(result.error.detail).toBe('ana@example.com is taken');
      // @ts-expect-error not a code of this route
      expect(code === 'NOPE').toBe(false);
      expect(code).toBe('EMAIL_TAKEN');
    }
  });

  it('keeps string codes on the untyped client', () => {
    const untyped: Equals<Extract<ClientResult<unknown>, { kind: 'problem' }>['error']['code'], string | undefined> = true;
    expect(untyped).toBe(true);
    expect(typeof createClient).toBe('function');
  });
});
