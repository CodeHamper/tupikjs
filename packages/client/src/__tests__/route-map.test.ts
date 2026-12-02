import { describe, expect, expectTypeOf, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import type { RouteMap } from '../index.js';

describe('Phase R — RouteMap keys routes by `${method} ${path}`', () => {
  const app = createApp()
    .register(createModule('/users').access('public').get('/:id', { handler: (ctx) => ({ id: ctx.params['id'] }) }))
    .register(createModule('/users').access('public').post('/', { handler: () => ({ created: true }) }))
    .register(createModule().access('public').get('/health', { handler: () => 'ok' }));

  type Map = RouteMap<typeof app>;

  it('has exactly one key per method + path', () => {
    expectTypeOf<keyof Map>().toEqualTypeOf<'GET /users/:id' | 'POST /users' | 'GET /health'>();
    expect(app.routes.map((route) => `${route.method} ${route.path}`).sort()).toEqual([
      'GET /health',
      'GET /users/:id',
      'POST /users',
    ]);
  });

  it('indexes to the route type info for that key', () => {
    expectTypeOf<Map['GET /users/:id']['method']>().toEqualTypeOf<'GET'>();
    expectTypeOf<Map['GET /users/:id']['path']>().toEqualTypeOf<'/users/:id'>();
    expectTypeOf<Map['POST /users']['output']>().toEqualTypeOf<{ created: boolean }>();
  });

  it('is empty for a value without routes', () => {
    expectTypeOf<keyof RouteMap<{ readonly x: 1 }>>().toEqualTypeOf<never>();
  });
});
