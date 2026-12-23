import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createApp, createModule, defineErrors } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { createClient, createTypedClient } from '../index.js';
import type { AccessProblemCode, ClientResult, EngineProblemCode, RouteErrorCode } from '../index.js';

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
const nonEmpty: StandardSchemaV1<unknown, { name: string }> = {
  '~standard': {
    version: 1,
    vendor: 'test',
    validate: (value) =>
      typeof (value as { name?: unknown } | undefined)?.name === 'string'
        ? { value: value as { name: string } }
        : { issues: [{ message: 'Required', path: ['name'] }] },
  },
};
const teams = createModule<Record<string, unknown>, '/teams'>('/teams').post('/', {
  access: 'public',
  schema: { body: nonEmpty },
  handler: (ctx) => ({ name: ctx.body.name }),
});
const app = createApp().register(users).register(teams);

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
  it('types error.code as the declared codes plus the codes of the engine', async () => {
    const declared: Equals<NonNullable<PostProblem['code']>, 'EMAIL_TAKEN' | 'QUOTA' | AccessProblemCode | EngineProblemCode> = true;
    const none: Equals<NonNullable<GetProblem['code']>, AccessProblemCode | EngineProblemCode> = true;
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

  it('types and returns VALIDATION_ERROR for a request refused by a schema', async () => {
    // The cast sends what a caller outside TypeScript could: the server is the one that refuses it.
    const result = await client().post('/teams', { body: {} as { name: string } });
    if (result.ok || result.kind !== 'problem') throw new Error('expected a problem');
    expect(result.response.status).toBe(400);
    // Compiles only while the union has the code.
    if (result.error.code !== 'VALIDATION_ERROR') throw new Error('unexpected code ' + String(result.error.code));
    expect(result.error['errors']).toEqual([{ pointer: '/body/name', message: 'Required' }]);
  });

  it('types the codes an app with errorFormat problem answers', async () => {
    const problems = createApp({ errorFormat: 'problem' }).register(teams);
    const typed = createTypedClient<typeof problems>({
      baseUrl: 'http://api',
      headers: { 'content-type': 'text/plain' },
      fetch: ((input: Request) => problems.fetch(input)) as typeof fetch,
    });
    const result = await typed.post('/teams', { body: { name: 'a' } });
    if (result.ok || result.kind !== 'problem') throw new Error('expected a problem');
    if (result.error.code !== 'UNSUPPORTED_MEDIA_TYPE') throw new Error('unexpected code ' + String(result.error.code));
    expect(result.error.status).toBe(415);
  });

  it('has every code the engine and the drivers write', () => {
    // `satisfies` keeps the keys equal to the union; the sources below keep the union equal to the code.
    const known = {
      BAD_REQUEST: true, FORBIDDEN: true, HTTP_ERROR: true, INTERNAL_ERROR: true, INVALID_BODY: true, INVALID_PARAM: true,
      METHOD_NOT_ALLOWED: true, NOT_FOUND: true, PAYLOAD_TOO_LARGE: true, UNAUTHORIZED: true, UNSUPPORTED_MEDIA_TYPE: true,
      UPGRADE_REQUIRED: true, VALIDATION_ERROR: true,
    } satisfies Record<AccessProblemCode | EngineProblemCode, true>;
    const files = [
      'core/src/access.ts', 'core/src/app.ts', 'core/src/body.ts', 'core/src/errors.ts', 'core/src/http.ts', 'core/src/validation.ts',
      'node/src/server.ts', 'node/src/websocket.ts', 'uws/src/uws.ts', 'uws/src/websocket.ts',
    ];
    const written = new Set(
      files.flatMap((file) =>
        [...readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8').matchAll(/(?:code: |code \?\? |, )'([A-Z]+(?:_[A-Z]+)+|UNAUTHORIZED|FORBIDDEN)'/g)].map((match) => match[1]),
      ),
    );
    // Written for logs and traces only: the client it is about has already left, so it is no code a client can get.
    expect(written.delete('CLIENT_DISCONNECTED')).toBe(true);
    expect([...written].sort()).toEqual(Object.keys(known).sort());
  });

  it('keeps string codes on the untyped client', () => {
    const untyped: Equals<Extract<ClientResult<unknown>, { kind: 'problem' }>['error']['code'], string | undefined> = true;
    expect(untyped).toBe(true);
    expect(typeof createClient).toBe('function');
  });
});
