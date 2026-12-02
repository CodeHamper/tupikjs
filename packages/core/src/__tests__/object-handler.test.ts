import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createModule } from '../module.js';

/** Exact type equality (fails on `any`, unions widened to supersets, etc.). */
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

/** Same projections `@tupik/client` uses: `AppRoutes` and `OutputOf` (the typed client's `data`). */
type RoutesOf<TApp> = TApp extends { readonly '~routes'?: infer TRoutes } ? Exclude<TRoutes, undefined> : never;
type RouteAt<TApp, TMethod, TPath> = Extract<RoutesOf<TApp>, { readonly method: TMethod; readonly path: TPath }>;
type DataOf<TApp, TMethod, TPath> =
  RouteAt<TApp, TMethod, TPath> extends { readonly output: infer TOutput } ? TOutput : never;

function request(path: string, init?: RequestInit): Request {
  return new Request('http://localhost' + path, init);
}

interface Deps extends Record<string, unknown> {
  db: { find: (id: string) => { id: string; name: string } };
}

describe('object-returning handlers (Phase T)', () => {
  it('types ctx (deps, params, query) inside a handler that returns an object literal', async () => {
    const users = createModule<Deps, '/users'>('/users').access('public').get('/:id', {
      handler: (ctx) => {
        const params: Record<string, string> = ctx.params;
        const query: Record<string, string | string[]> = ctx.query;
        const user = ctx.deps.db.find(params['id'] ?? '');
        return { user, hasQuery: Object.keys(query).length > 0 };
      },
    });
    const app = createApp<Deps>({ services: { db: { find: (id: string) => ({ id, name: `user ${id}` }) } } }).register(users);

    const ok: Equal<
      DataOf<typeof app, 'GET', '/users/:id'>,
      { user: { id: string; name: string }; hasQuery: boolean }
    > = true;
    expect(ok).toBe(true);

    const res = await app.fetch(request('/users/7?x=1'));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/application\/json/);
    await expect(res.json()).resolves.toEqual({ user: { id: '7', name: 'user 7' }, hasQuery: true });
  });

  it('keeps ctx.status(201) when the handler returns an object literal', async () => {
    const app = createApp().register(
      createModule('/items').access('public').post('/', {
        handler: (ctx) => {
          ctx.status(201).header('x-created', 'yes');
          return { created: true, id: 42 };
        },
      }),
    );

    const ok: Equal<DataOf<typeof app, 'POST', '/items'>, { created: boolean; id: number }> = true;
    expect(ok).toBe(true);

    const res = await app.fetch(request('/items', { method: 'POST' }));
    expect(res.status).toBe(201);
    expect(res.headers.get('x-created')).toBe('yes');
    await expect(res.json()).resolves.toEqual({ created: true, id: 42 });
  });

  it('records the exact object-literal output per route across chained register calls', async () => {
    const app = createApp()
      .register(createModule().access('public').get('/a', { handler: () => ({ a: 1 }) }))
      .register(createModule('/b').access('public').post('/:id', { handler: (ctx) => ({ b: ctx.params['id'] }) }))
      .register(createModule().access('public').get('/c', { handler: async () => ({ c: true as const }) }));

    const paths: Equal<RoutesOf<typeof app>['path'], '/a' | '/b/:id' | '/c'> = true;
    const a: Equal<DataOf<typeof app, 'GET', '/a'>, { a: number }> = true;
    const b: Equal<DataOf<typeof app, 'POST', '/b/:id'>, { b: string | undefined }> = true;
    const c: Equal<DataOf<typeof app, 'GET', '/c'>, { c: true }> = true;
    expect([paths, a, b, c]).toEqual([true, true, true, true]);

    await expect((await app.fetch(request('/a'))).json()).resolves.toEqual({ a: 1 });
    await expect((await app.fetch(request('/b/9', { method: 'POST' }))).json()).resolves.toEqual({ b: '9' });
    await expect((await app.fetch(request('/c'))).json()).resolves.toEqual({ c: true });
  });

  it('mixes chained and variadic register without losing routes', () => {
    const app = createApp()
      .register(createModule().access('public').get('/one', { handler: () => ({ one: 1 }) }))
      .register(
        createModule().access('public').get('/two', { handler: () => ({ two: 'x' }) }),
        createModule().access('public').get('/three', { handler: (ctx) => ctx.json({ three: 3 }) }),
      )
      .register(createModule().access('public').get('/four', { handler: () => 'four' }));

    const paths: Equal<RoutesOf<typeof app>['path'], '/one' | '/two' | '/three' | '/four'> = true;
    const two: Equal<DataOf<typeof app, 'GET', '/two'>, { two: string }> = true;
    const three: Equal<DataOf<typeof app, 'GET', '/three'>, unknown> = true;
    const four: Equal<DataOf<typeof app, 'GET', '/four'>, 'four'> = true;
    expect([paths, two, three, four]).toEqual([true, true, true, true]);
    expect(app.routes.map((route) => route.path)).toEqual(['/one', '/two', '/three', '/four']);
  });

  it('still accepts explicit type arguments on the first register of an app', () => {
    const module = createModule().access('public').get('/x', { handler: () => ({ x: 1 }) });
    type ModuleRoutes = Exclude<(typeof module)['~routes'], undefined>;
    const app = createApp().register<ModuleRoutes, ''>(module);

    const ok: Equal<DataOf<typeof app, 'GET', '/x'>, { x: number }> = true;
    expect(ok).toBe(true);
    expect(app.routes.map((route) => route.path)).toEqual(['/x']);
  });
});
