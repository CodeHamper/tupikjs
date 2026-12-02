import { describe, expectTypeOf, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import type { AppRoutes, MethodRoutes, RouteMap, TypedClient } from '../index.js';

describe('Phase S — MethodRoutes keys each method by bare path', () => {
  const app = createApp()
    .register(createModule('/users').access('public').get('/:id', { handler: (ctx) => ({ id: ctx.params['id'] }) }))
    .register(createModule('/users').access('public').post('/', { handler: () => ({ created: true }) }))
    .register(createModule().access('public').get('/health', { handler: () => 'ok' }));

  type Routes = AppRoutes<typeof app>;

  it('has one key per path registered for the method', () => {
    expectTypeOf<keyof MethodRoutes<Routes, 'GET'>>().toEqualTypeOf<'/users/:id' | '/health'>();
    expectTypeOf<keyof MethodRoutes<Routes, 'POST'>>().toEqualTypeOf<'/users'>();
    expectTypeOf<keyof MethodRoutes<Routes, 'DELETE'>>().toEqualTypeOf<never>();
  });

  it('indexes to the same route type info as RouteMap', () => {
    type Map = RouteMap<typeof app>;
    expectTypeOf<MethodRoutes<Routes, 'GET'>['/users/:id']>().toEqualTypeOf<Map['GET /users/:id']>();
    expectTypeOf<MethodRoutes<Routes, 'POST'>['/users']['output']>().toEqualTypeOf<{ created: boolean }>();
    expectTypeOf<MethodRoutes<Routes, 'GET'>['/health']['output']>().toEqualTypeOf<'ok'>();
  });

  it('types each typed-client method with the same paths and data as MethodRoutes', () => {
    type Client = TypedClient<Routes>;
    expectTypeOf<Parameters<Client['get']>[0]>().toEqualTypeOf<keyof MethodRoutes<Routes, 'GET'> & string>();
    expectTypeOf<Parameters<Client['post']>[0]>().toEqualTypeOf<keyof MethodRoutes<Routes, 'POST'> & string>();
    expectTypeOf<Parameters<Client['delete']>[0]>().toEqualTypeOf<never>();
    type HealthData = Extract<Awaited<ReturnType<Client['get']>>, { ok: true }>['data'];
    expectTypeOf<HealthData>().toEqualTypeOf<MethodRoutes<Routes, 'GET'>[keyof MethodRoutes<Routes, 'GET'>]['output']>();
  });
});

describe('AppRoutes edge cases', () => {
  it('is never for an app without routes and unknown for a type without `~routes`', () => {
    expectTypeOf<AppRoutes<ReturnType<typeof createApp>>>().toEqualTypeOf<never>();
    expectTypeOf<AppRoutes<{}>>().toEqualTypeOf<unknown>();
    expectTypeOf<AppRoutes<string>>().toEqualTypeOf<never>();
  });
});
