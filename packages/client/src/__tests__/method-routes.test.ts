import { describe, expectTypeOf, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import type { AppRoutes, MethodRoutes, RouteMap } from '../index.js';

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
});
