import { describe, expect, it } from 'vitest';
import { createApp } from '../app.js';
import type { TupikApp } from '../app.js';
import { createModule } from '../module.js';

function request(path: string, init?: RequestInit): Request {
  return new Request('http://localhost' + path, init);
}

/** Route union carried by an app (same projection `@tupik/client` uses). */
type RoutesOf<TApp> = TApp extends { readonly '~routes'?: infer TRoutes } ? Exclude<TRoutes, undefined> : never;
type PathsOf<TApp> = RoutesOf<TApp> extends infer R ? (R extends { readonly path: infer P } ? P : never) : never;

describe('TupikApp.register — variadic', () => {
  it('registers every module in one call and dispatches each route', async () => {
    const users = createModule('/users').access('public').get('/', { handler: () => 'users' });
    const posts = createModule('/posts').access('public').get('/:id', { handler: (ctx) => `post ${ctx.params.id}` });
    const health = createModule().access('public').get('/health', { handler: (ctx) => ctx.json({ ok: true }) });

    const app = createApp().register(users, posts, health);

    expect(app.routes.map((route) => `${route.method} ${route.path}`)).toEqual([
      'GET /users',
      'GET /posts/:id',
      'GET /health',
    ]);
    await expect((await app.fetch(request('/users'))).text()).resolves.toBe('users');
    await expect((await app.fetch(request('/posts/7'))).text()).resolves.toBe('post 7');
    await expect((await app.fetch(request('/health'))).json()).resolves.toEqual({ ok: true });
  });

  it('throws /Duplicate route/ for the same route in two modules of one call', () => {
    const a = createModule().access('public').get('/same', { handler: () => 'a' });
    const b = createModule().access('public').get('/same', { handler: () => 'b' });

    expect(() => createApp().register(a, b)).toThrow(/Duplicate route/);
  });

  it('matches the chained form: same routes, same order', () => {
    const make = () =>
      [
        createModule('/a').access('public').get('/', { handler: () => 'a' }).post('/x', { handler: () => 'ax' }),
        createModule('/b').access('public').get('/', { handler: () => 'b' }),
      ] as const;

    const [a1, b1] = make();
    const [a2, b2] = make();
    const variadic = createApp().register(a1, b1);
    const chained = createApp().register(a2).register(b2);

    const shape = (app: { routes: readonly { method: string; path: string }[] }) =>
      app.routes.map((route) => `${route.method} ${route.path}`);
    expect(shape(variadic)).toEqual(shape(chained));
  });

  it('runs the lifecycle hooks of every registered module', async () => {
    const calls: string[] = [];
    const a = createModule('/a').access('public')
      .onStartup(() => void calls.push('start a'))
      .onShutdown(() => void calls.push('stop a'))
      .onRequest(() => void calls.push('req a'))
      .get('/', { handler: () => 'a' });
    const b = createModule('/b').access('public')
      .onStartup(() => void calls.push('start b'))
      .onShutdown(() => void calls.push('stop b'))
      .onSend((_ctx, response) => {
        calls.push('send b');
        return response;
      })
      .get('/', { handler: () => 'b' });

    const app = createApp().register(a, b);
    await app.start();
    await app.fetch(request('/a'));
    await app.fetch(request('/b'));
    await app.stop();

    expect(calls).toEqual(['start a', 'start b', 'req a', 'send b', 'stop b', 'stop a']);
  });

  it('accumulates the route union of all modules in the app type', () => {
    const app = createApp()
      .register(createModule('/one').access('public').get('/', { handler: () => 'one' }))
      .register(
        createModule('/two').access('public').get('/', { handler: () => 'two' }),
        createModule('/three').access('public').post('/:id', { handler: () => 'three' }),
      );

    const paths: PathsOf<typeof app>[] = ['/one', '/two', '/three/:id'];
    // @ts-expect-error '/missing' is not a registered path
    const missing: PathsOf<typeof app> = '/missing';
    expect(paths).toHaveLength(3);
    expect(missing).toBe('/missing');
  });

  it('register() with zero modules is a no-op returning the same app', async () => {
    const app = createApp().register(createModule().access('public').get('/', { handler: () => 'root' }));
    const same: TupikApp<Record<string, unknown>, RoutesOf<typeof app>> = app.register();

    expect(same).toBe(app);
    expect(app.routes).toHaveLength(1);
    await expect((await app.fetch(request('/'))).text()).resolves.toBe('root');
  });

  it('rejects an explicit type argument on register once the app carries routes', () => {
    const app = createApp().register(createModule('/first').access('public').get('/', { handler: () => 'first' }));
    const second = createModule('/second').access('public').get('/', { handler: () => 'second' });

    // @ts-expect-error TS2684: explicit type args fix TAppRoutes to never on a union-typed receiver
    const rejected = app.register<RoutesOf<typeof second>, '/second'>(second);

    expect(rejected).toBe(app);
    expect(app.routes.map((route) => `${route.method} ${route.path}`)).toEqual(['GET /first', 'GET /second']);
  });

  it('chains a variadic register with single-module registers', async () => {
    const app = createApp()
      .register(createModule('/a').access('public').get('/', { handler: () => 'a' }), createModule('/b').access('public').get('/', { handler: () => 'b' }))
      .register(createModule('/c').access('public').get('/', { handler: () => 'c' }));

    expect(app.routes).toHaveLength(3);
    await expect((await app.fetch(request('/c'))).text()).resolves.toBe('c');
  });
});
