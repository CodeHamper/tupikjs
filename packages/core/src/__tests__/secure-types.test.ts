import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { defineErrors } from '../catalog.js';
import { classify } from '../data-classes.js';
import { createModule } from '../module.js';
import type { RouteTypeInfo, StandardSchemaV1 } from '../types.js';

/**
 * Type-level guarantees of the secure-by-construction contract. The runtime
 * part only keeps vitest happy; the assertions are the `@ts-expect-error`
 * lines and `Equal` checks, verified by `pnpm typecheck`.
 */
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
type RoutesOf<T> = T extends { readonly '~routes'?: infer TRoutes } ? Exclude<TRoutes, undefined> : never;

interface User {
  id: string;
  email: string;
  address: { city: string };
  tags: { label: string }[];
}

const user: StandardSchemaV1<unknown, User> = {
  '~standard': { version: 1, vendor: 'test', validate: (value) => ({ value: value as User }) },
};

const errors = defineErrors({ A: { status: 403, title: 'A' }, B: { status: 409, title: 'B' } });
const typed = <const P extends string>(prefix: P) => createModule<Record<string, unknown>, P, User>(prefix);

describe('secure-by-construction types', () => {
  it('requires access when the module has no default', () => {
    // @ts-expect-error -- `access` is required without a module default.
    createModule().get('/', { handler: () => 'x' });
    createModule().get('/', { access: 'public', handler: () => 'x' });
    createModule('/m', { access: 'public' }).get('/', { handler: () => 'x' });
    createModule('/m').access('authenticated').get('/', { handler: () => 'x' });
    expect(true).toBe(true);
  });

  it('narrows ctx.principal by access', () => {
    typed('/a').get('/pub', {
      access: 'public',
      handler: (ctx) => {
        const principal: null = ctx.principal;
        return String(principal);
      },
    });
    typed('/a').get('/auth', { access: 'authenticated', handler: (ctx) => ctx.principal.email });
    typed('/a').get('/opt', {
      access: { auth: 'optional' },
      handler: (ctx) => {
        // @ts-expect-error -- optional auth: the principal may be null.
        ctx.principal.email;
        return ctx.principal?.email ?? '';
      },
    });
    typed('/a').get('/pol', { access: (ctx) => ctx.principal.email.endsWith('@x'), handler: (ctx) => ctx.principal.id });
    typed('/a').access('authenticated').get('/def', { handler: (ctx) => ctx.principal.id });
    typed('/a').get('/own/:id', {
      schema: { params: {} as StandardSchemaV1<unknown, { id: number }> },
      access: { owner: (ctx) => ctx.params.id },
      handler: (ctx) => ctx.principal.id,
    });
    expect(true).toBe(true);
  });

  it('checks the principal type of authenticate against the module', () => {
    const app = createApp({ authenticate: () => ({ id: '1', email: 'a', address: { city: 'c' }, tags: [] }) as User | null });
    app.register(typed('/ok').get('/', { access: 'authenticated', handler: () => 'x' }));
    const other = createApp({ authenticate: () => ({ sub: 1 }) });
    // @ts-expect-error -- the module expects a `User` principal.
    other.register(typed('/bad').get('/', { access: 'authenticated', handler: () => 'x' }));
    expect(true).toBe(true);
  });

  it('types ctx.fail with the declared error codes and carries them in the route type', () => {
    const app = createApp().register(
      createModule('/e').get('/', {
        access: 'public',
        errors: [errors.A],
        handler: (ctx) => {
          // @ts-expect-error -- B is not declared on this route.
          if (ctx.query['b'] !== undefined) ctx.fail('B');
          return ctx.fail('A');
        },
      }),
    );
    type Route = RoutesOf<typeof app>;
    const sameErrors: Equal<Route extends RouteTypeInfo<'GET', '/e', infer _S, infer _O, infer E> ? E : never, typeof errors.A> = true;
    expect(sameErrors).toBe(true);
  });

  it('checks classify paths against the schema output', () => {
    classify(user, { email: 'pii', 'address.city': 'pii', 'tags.label': 'secret' });
    // @ts-expect-error -- `mail` is not a field of User.
    classify(user, { mail: 'pii' });
    // @ts-expect-error -- unknown class (also rejected at runtime).
    expect(() => classify(user, { email: 'private' })).toThrow('unknown data class');
    classify(user, {}, { fields: ['id', 'address.city'] });
    expect(true).toBe(true);
  });
});
