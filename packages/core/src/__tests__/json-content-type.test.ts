import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { createContext } from '../context.js';
import { classify } from '../data-classes.js';
import { ACCEPTS_LIGHT_RESPONSE, LIGHT_RESPONSE } from '../light-response.js';
import { createModule } from '../module.js';
import type { StandardSchemaV1 } from '../types.js';

const context = (light = false) =>
  createContext({ req: Object.assign(new Request('http://localhost/'), light && { [ACCEPTS_LIGHT_RESPONSE]: true }), deps: {} });

describe('ctx.json(data, contentType)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('defaults to application/json; charset=utf-8', () => {
    expect(context().json({ ok: true }).headers.get('content-type')).toBe('application/json; charset=utf-8');
  });

  it.each(['application/json', 'application/vnd.api+json', 'application/json; charset=utf-8; profile="x"'])('sends %s as given', async (type) => {
    const response = context().status(201).json({ ok: true }, type);
    expect(response.status).toBe(201);
    expect(response.headers.get('content-type')).toBe(type);
    expect(await response.json()).toEqual({ ok: true });
  });

  it('wins over a content-type set on the context, and keeps the other headers', () => {
    const ctx = context();
    ctx.header('content-type', 'application/ld+json').header('x-a', '1');
    const response = ctx.json({}, 'application/json');
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(response.headers.get('x-a')).toBe('1');
    // Only that response: the draft of the context is as it was.
    expect(ctx.json({}).headers.get('content-type')).toBe('application/ld+json');
  });

  it('does not change the next answer of the same context', () => {
    const ctx = context();
    ctx.json({}, 'application/vnd.api+json');
    expect(ctx.json({}).headers.get('content-type')).toBe('application/json; charset=utf-8');
  });

  it('refuses a value that would split the header, on every driver', () => {
    // A light response goes to the driver as raw strings, so a type given by the handler takes the checked path.
    for (const light of [false, true]) {
      expect(() => context(light).json({}, 'application/json\r\nset-cookie: a=1')).toThrow(TypeError);
    }
    const isLight = (response: Response): boolean => (response as { [LIGHT_RESPONSE]?: unknown })[LIGHT_RESPONSE] !== undefined;
    expect(isLight(context(true).json({}))).toBe(true);
    expect(isLight(context(true).json({}, 'application/json'))).toBe(false);
  });

  it('still shapes the response: undeclared and secret fields do not leave', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const User: StandardSchemaV1 = classify(
      { '~standard': { version: 1, vendor: 'test', validate: (value: unknown) => ({ value }) } } as StandardSchemaV1<unknown, { id: string; hash: string }>,
      { hash: 'secret' },
      { fields: ['id', 'hash'] },
    );
    const app = createApp().register(
      createModule().get('/', {
        access: 'public',
        schema: { response: { 200: User } },
        handler: (ctx) => ctx.json({ id: '1', hash: 'h', internal: true }, 'application/json'),
      }),
    );
    const response = await app.fetch(new Request('http://localhost/'));
    expect(response.headers.get('content-type')).toBe('application/json');
    expect(await response.json()).toEqual({ id: '1' });
  });
});
