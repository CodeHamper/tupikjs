import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import { createModule } from '../module.js';
import type { RouteSchema, RouteTypeInfo, StandardSchemaV1 } from '../types.js';

/** Exact type equality (fails on `any`, unions widened to supersets, etc.). */
type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

/** Same projections `@tupik/client` uses: `AppRoutes` and `OutputOf` (the typed client's `data`). */
type RoutesOf<T> = T extends { readonly '~routes'?: infer TRoutes } ? Exclude<TRoutes, undefined> : never;
type RouteAt<T, TMethod, TPath> = Extract<RoutesOf<T>, { readonly method: TMethod; readonly path: TPath }>;
type DataOf<T, TMethod, TPath> = RouteAt<T, TMethod, TPath> extends { readonly output: infer TOutput } ? TOutput : never;

function passthrough<T>(): StandardSchemaV1<unknown, T> {
  return { '~standard': { version: 1, vendor: 'test', validate: (value) => ({ value: value as T }) } };
}

function request(path: string, init?: RequestInit): Request {
  return new Request('http://localhost' + path, init);
}

interface Deps extends Record<string, unknown> {
  greet: (name: string) => string;
}

const pageQuery = passthrough<{ page: string }>();

/** 20 verbs chained on ONE module (Phase U: linear type cost for this shape). */
const api = createModule('/api').access('public')
  .get('/r0', { handler: () => ({ r0: 0 }) })
  .post('/r1', {
    handler: (ctx) => {
      ctx.status(201);
      return { created: true, id: 1 };
    },
  })
  .put('/r2/:id', { handler: (ctx) => ({ r2: ctx.params['id'] }) })
  .delete('/r3/:id', { handler: (ctx) => ({ deleted: ctx.params['id'] }) })
  .patch('/r4', { handler: () => ({ r4: [4] }) })
  .get('/r5', { schema: { query: pageQuery }, handler: (ctx) => ({ page: ctx.query.page }) })
  .get('/r6', { handler: (ctx) => ({ q: ctx.query['q'] }) })
  .post('/r7', { handler: async () => ({ r7: 'seven' as const }) })
  .get('/r8', { handler: () => 'eight' })
  .get('/r9', { handler: (ctx) => ctx.json({ r9: 9 }) })
  .route('GET', '/r10', { handler: () => ({ r10: true }) })
  .get('/r11/:a/:b', { handler: (ctx) => ({ a: ctx.params['a'], b: ctx.params['b'] }) })
  .post('/r12', { handler: () => ({ nested: { deep: [{ x: 12 }] } }) })
  .put('/r13', { handler: () => ({ r13: null }) })
  .patch('/r14/:id', { handler: (ctx) => ({ r14: Number(ctx.params['id']) }) })
  .delete('/r15', { handler: () => undefined })
  .options('/r16', { handler: () => ({ allow: 'GET' }) })
  .head('/r17', { handler: (ctx) => ctx.text('') })
  .get('/r18', { handler: () => ({ r18: 18 }) })
  .get('/', { handler: () => ({ root: true }) });

const app = createApp().register(api);

describe('20 verbs chained on one module (Phase U)', () => {
  it('records every route and the exact output per path', () => {
    const paths: Equal<
      RoutesOf<typeof app>['path'],
      | '/api/r0'
      | '/api/r1'
      | '/api/r2/:id'
      | '/api/r3/:id'
      | '/api/r4'
      | '/api/r5'
      | '/api/r6'
      | '/api/r7'
      | '/api/r8'
      | '/api/r9'
      | '/api/r10'
      | '/api/r11/:a/:b'
      | '/api/r12'
      | '/api/r13'
      | '/api/r14/:id'
      | '/api/r15'
      | '/api/r16'
      | '/api/r17'
      | '/api/r18'
      | '/api'
    > = true;
    const moduleAndApp: Equal<RoutesOf<typeof api>, RoutesOf<typeof app>> = true;
    const outputs: [
      Equal<DataOf<typeof app, 'GET', '/api/r0'>, { r0: number }>,
      Equal<DataOf<typeof app, 'POST', '/api/r1'>, { created: boolean; id: number }>,
      Equal<DataOf<typeof app, 'PUT', '/api/r2/:id'>, { r2: string | undefined }>,
      Equal<DataOf<typeof app, 'DELETE', '/api/r3/:id'>, { deleted: string | undefined }>,
      Equal<DataOf<typeof app, 'PATCH', '/api/r4'>, { r4: number[] }>,
      Equal<DataOf<typeof app, 'GET', '/api/r5'>, { page: string }>,
      Equal<DataOf<typeof app, 'GET', '/api/r6'>, { q: string | string[] | undefined }>,
      Equal<DataOf<typeof app, 'POST', '/api/r7'>, { r7: 'seven' }>,
      Equal<DataOf<typeof app, 'GET', '/api/r8'>, 'eight'>,
      Equal<DataOf<typeof app, 'GET', '/api/r9'>, unknown>,
      Equal<DataOf<typeof app, 'GET', '/api/r10'>, { r10: boolean }>,
      Equal<DataOf<typeof app, 'GET', '/api/r11/:a/:b'>, { a: string | undefined; b: string | undefined }>,
      Equal<DataOf<typeof app, 'POST', '/api/r12'>, { nested: { deep: { x: number }[] } }>,
      Equal<DataOf<typeof app, 'PUT', '/api/r13'>, { r13: null }>,
      Equal<DataOf<typeof app, 'PATCH', '/api/r14/:id'>, { r14: number }>,
      Equal<DataOf<typeof app, 'DELETE', '/api/r15'>, undefined>,
      Equal<DataOf<typeof app, 'OPTIONS', '/api/r16'>, { allow: string }>,
      Equal<DataOf<typeof app, 'HEAD', '/api/r17'>, unknown>,
      Equal<DataOf<typeof app, 'GET', '/api/r18'>, { r18: number }>,
      Equal<DataOf<typeof app, 'GET', '/api'>, { root: boolean }>,
    ] = [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
    // Method is part of the key: `/api/r0` is GET-only.
    const wrongMethod: Equal<RouteAt<typeof app, 'POST', '/api/r0'>, never> = true;

    expect([paths, moduleAndApp, wrongMethod]).toEqual([true, true, true]);
    expect(outputs.every(Boolean)).toBe(true);
    expect(app.routes).toHaveLength(20);
  });

  it('keeps each union member a RouteTypeInfo with the declared schema', () => {
    const r5: Equal<
      RouteAt<typeof app, 'GET', '/api/r5'>,
      RouteTypeInfo<'GET', '/api/r5', { query: StandardSchemaV1<unknown, { page: string }> }, { page: string }>
    > = true;
    const r0: Equal<RouteAt<typeof app, 'GET', '/api/r0'>, RouteTypeInfo<'GET', '/api/r0', RouteSchema, { r0: number }>> =
      true;
    expect([r5, r0]).toEqual([true, true]);
  });

  it('dispatches every chained route with params and query', async () => {
    await expect((await app.fetch(request('/api/r0'))).json()).resolves.toEqual({ r0: 0 });
    await expect((await app.fetch(request('/api/r2/5', { method: 'PUT' }))).json()).resolves.toEqual({ r2: '5' });
    await expect((await app.fetch(request('/api/r3/6', { method: 'DELETE' }))).json()).resolves.toEqual({
      deleted: '6',
    });
    await expect((await app.fetch(request('/api/r5?page=3'))).json()).resolves.toEqual({ page: '3' });
    await expect((await app.fetch(request('/api/r6?q=x'))).json()).resolves.toEqual({ q: 'x' });
    await expect((await app.fetch(request('/api/r7', { method: 'POST' }))).json()).resolves.toEqual({ r7: 'seven' });
    await expect((await app.fetch(request('/api/r8'))).text()).resolves.toBe('eight');
    await expect((await app.fetch(request('/api/r9'))).json()).resolves.toEqual({ r9: 9 });
    await expect((await app.fetch(request('/api/r10'))).json()).resolves.toEqual({ r10: true });
    await expect((await app.fetch(request('/api/r11/x/y'))).json()).resolves.toEqual({ a: 'x', b: 'y' });
    await expect((await app.fetch(request('/api/r14/14', { method: 'PATCH' }))).json()).resolves.toEqual({ r14: 14 });
    await expect((await app.fetch(request('/api/r16', { method: 'OPTIONS' }))).json()).resolves.toEqual({
      allow: 'GET',
    });
    expect((await app.fetch(request('/api/r17', { method: 'HEAD' }))).status).toBe(200);
    await expect((await app.fetch(request('/api'))).json()).resolves.toEqual({ root: true });
    expect((await app.fetch(request('/api/r0', { method: 'POST' }))).status).not.toBe(200);
    expect(app.routes.map((route) => route.path).slice(-2)).toEqual(['/api/r18', '/api']);
  });

  it('keeps ctx.status(201) with an object return in the middle of the chain', async () => {
    const res = await app.fetch(request('/api/r1', { method: 'POST' }));
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ created: true, id: 1 });
  });

  it('keeps explicit createModule<Deps, prefix>, use() and variadic register working', async () => {
    const users = createModule<Deps, '/users'>('/users').access('public')
      .use(async (_ctx, next) => next())
      .get('/:id', { handler: (ctx) => ({ hello: ctx.deps.greet(ctx.params['id'] ?? '') }) })
      .use(async (_ctx, next) => next())
      .post('/', {
        handler: (ctx) => {
          ctx.status(201);
          return { created: ctx.deps.greet('new') };
        },
      });
    const extra = createModule<Deps, '/extra'>('/extra').access('public').get('/', { handler: () => ({ extra: 1 }) });
    const typed = createApp<Deps>({ services: { greet: (name: string) => `hi ${name}` } }).register(users, extra);

    const paths: Equal<RoutesOf<typeof typed>['path'], '/users/:id' | '/users' | '/extra'> = true;
    const user: Equal<DataOf<typeof typed, 'GET', '/users/:id'>, { hello: string }> = true;
    const created: Equal<DataOf<typeof typed, 'POST', '/users'>, { created: string }> = true;
    expect([paths, user, created]).toEqual([true, true, true]);

    await expect((await typed.fetch(request('/users/ana'))).json()).resolves.toEqual({ hello: 'hi ana' });
    const res = await typed.fetch(request('/users', { method: 'POST' }));
    expect(res.status).toBe(201);
    await expect(res.json()).resolves.toEqual({ created: 'hi new' });
  });

  it('still leaves wide-prefix modules (createModule<Deps>(prefix)) out of the route union', () => {
    const wide = createModule<Deps>('/wide').access('public')
      .get('/a', { handler: () => ({ a: 1 }) })
      .get('/b', { handler: () => ({ b: 2 }) });
    const none: Equal<RoutesOf<typeof wide>, never> = true;
    expect(none).toBe(true);
    expect(wide.routes.map((route) => route.path)).toEqual(['/wide/a', '/wide/b']);
  });

  it('rejects an explicit type argument on a verb once the module carries routes', () => {
    const routes = createModule('/explicit').access('public').get('/a', { handler: () => ({ a: 1 }) });

    // @ts-expect-error TS2684: explicit type args fix TSelfRoutes to never on a union-typed receiver
    const rejected = routes.get<'/b'>('/b', { handler: () => ({ b: 2 }) });

    // The type error does not change runtime: the call still registers the route.
    expect(rejected).toBe(routes);
    expect(routes.routes.map((route) => route.path)).toEqual(['/explicit/a', '/explicit/b']);
  });
});
