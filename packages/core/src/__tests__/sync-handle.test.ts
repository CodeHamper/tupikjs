import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '../index.js';
import type { StandardSchemaV1 } from '../index.js';

/** Standard Schema whose `validate` answers synchronously (typia, TypeBox, Ajv standalone...). */
function syncSchema<T>(check: (value: unknown) => value is T): StandardSchemaV1<unknown, T> {
  return {
    '~standard': {
      version: 1,
      vendor: 'test-sync',
      validate: (value) => (check(value) ? { value } : { issues: [{ message: 'invalid', path: ['id'] }] }),
    },
  };
}

function asyncSchema<T>(check: (value: unknown) => value is T): StandardSchemaV1<unknown, T> {
  const sync = syncSchema(check);
  return { '~standard': { ...sync['~standard'], validate: async (value) => sync['~standard'].validate(value) } };
}

const isIdQuery = (value: unknown): value is { id: string } =>
  typeof value === 'object' && value !== null && typeof (value as { id?: unknown }).id === 'string';

describe('app.handle', () => {
  it('returns the Response itself (no Promise) for a synchronous route', () => {
    const app = createApp().register(createModule().access('public').get('/', { handler: (ctx) => ctx.json({ ok: true }) }));
    const result = app.handle(new Request('http://localhost/'));
    expect(result).toBeInstanceOf(Response);
  });

  it('answers 404 synchronously for an unmatched path', async () => {
    const app = createApp().register(createModule().access('public').get('/', { handler: () => 'x' }));
    const result = app.handle(new Request('http://localhost/missing'));
    expect(result).toBeInstanceOf(Response);
    expect((result as Response).status).toBe(404);
  });

  it('returns a Promise when the handler is async', async () => {
    const app = createApp().register(createModule().access('public').get('/', { handler: async () => ({ ok: 1 }) }));
    const result = app.handle(new Request('http://localhost/'));
    expect(result).toBeInstanceOf(Promise);
    expect(await (await result).json()).toEqual({ ok: 1 });
  });

  it('turns a synchronous throw into a 500 response instead of throwing', async () => {
    const app = createApp({ exposeErrors: true })
      .onError(() => undefined)
      .register(
        createModule().access('public').get('/', {
          handler: () => {
            throw new Error('boom');
          },
        }),
      );
    const response = await app.handle(new Request('http://localhost/'));
    expect(response.status).toBe(500);
  });

  it('validates synchronously when the schema answers synchronously', async () => {
    const app = createApp().register(
      createModule().access('public').get('/q', { schema: { query: syncSchema(isIdQuery) }, handler: (ctx) => ctx.json({ id: ctx.query.id }) }),
    );
    const ok = app.handle(new Request('http://localhost/q?id=7'));
    expect(ok).toBeInstanceOf(Response);
    expect(await (ok as Response).json()).toEqual({ id: '7' });
    const bad = app.handle(new Request('http://localhost/q'));
    expect(bad).toBeInstanceOf(Response);
    expect((bad as Response).status).toBe(400);
    expect(await (bad as Response).json()).toMatchObject({ errors: [{ pointer: '/query/id', message: 'invalid' }] });
  });

  it('still awaits an async validator', async () => {
    const app = createApp().register(
      createModule().access('public').get('/q', { schema: { query: asyncSchema(isIdQuery) }, handler: (ctx) => ctx.json({ id: ctx.query.id }) }),
    );
    const ok = app.handle(new Request('http://localhost/q?id=7'));
    expect(ok).toBeInstanceOf(Promise);
    expect(await (await ok).json()).toEqual({ id: '7' });
    expect((await app.handle(new Request('http://localhost/q'))).status).toBe(400);
  });

  it('keeps hooks, middleware and HEAD on the async path with the same results', async () => {
    const order: string[] = [];
    const app = createApp()
      .onRequest(() => {
        order.push('request');
      })
      .preHandler(() => {
        order.push('pre');
      })
      .onSend((_ctx, response) => {
        order.push('send');
        return response;
      })
      .use(async (_ctx, next) => {
        order.push('mw');
        await next();
      })
      .register(createModule().access('public').get('/', { handler: () => 'hi' }));
    const response = await app.handle(new Request('http://localhost/'));
    expect(await response.text()).toBe('hi');
    expect(order).toEqual(['request', 'pre', 'mw', 'send']);
    const head = await app.handle(new Request('http://localhost/', { method: 'HEAD' }));
    expect(head.status).toBe(200);
    expect(head.body).toBeNull();
  });

  it('keeps fetch promise-based', async () => {
    const app = createApp().register(createModule().access('public').get('/', { handler: () => 'x' }));
    const pending = app.fetch(new Request('http://localhost/'));
    expect(pending).toBeInstanceOf(Promise);
    expect(await (await pending).text()).toBe('x');
  });
});
