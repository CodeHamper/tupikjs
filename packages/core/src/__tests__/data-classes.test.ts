import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../app.js';
import { classify, routeDataClasses, schemaDataClasses } from '../data-classes.js';
import { createModule } from '../module.js';
import type { StandardSchemaV1 } from '../types.js';

interface User {
  id: string;
  name: string;
  email: string;
  passwordHash?: string;
  address?: { city: string; street: string };
  tags?: { label: string; internal?: string }[];
}

function passthrough<T>(jsonSchema?: Record<string, unknown>): StandardSchemaV1<unknown, T> {
  const schema = { '~standard': { version: 1 as const, vendor: 'test', validate: (value: unknown) => ({ value: value as T }) } };
  return jsonSchema === undefined ? schema : Object.assign(schema, { jsonSchema });
}

const USER_JSON = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    email: { type: 'string' },
    passwordHash: { type: 'string' },
    address: { type: 'object', properties: { city: { type: 'string' } } },
    tags: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' } } } },
  },
};

const ROW = {
  id: 'u1',
  name: 'Ana',
  email: 'ana@example.com',
  passwordHash: 'x$hash',
  internalNote: 'do not leak',
  address: { city: 'Curitiba', street: 'Rua A' },
  tags: [{ label: 'vip', internal: 'score:9' }],
};

function request(path: string): Request {
  return new Request('http://localhost' + path);
}

function appFor(schema: StandardSchemaV1, options: Parameters<typeof createApp>[0] = {}) {
  return createApp(options).register(
    createModule('/u').get('/', { access: 'public', schema: { response: { 200: schema } }, handler: () => ROW }),
  );
}

describe('classify', () => {
  it('returns the same schema and records the classes by path', () => {
    const user = passthrough<User>();
    const classified = classify(user, { email: 'pii', passwordHash: 'secret', 'address.city': 'pii' });
    expect(classified).toBe(user);
    expect(schemaDataClasses(user)).toEqual({ pii: ['email', 'address.city'], secret: ['passwordHash'] });
  });

  it('rejects an unknown class with a teaching error', () => {
    expect(() => classify(passthrough<User>(), { email: 'private' as 'pii' })).toThrow(
      "unknown data class 'private' for 'email': use 'pii', 'health' or 'secret'",
    );
  });
});

describe('response shaping', () => {
  it("strips undeclared fields using the schema's JSON Schema (default 'strip')", async () => {
    const app = appFor(passthrough<User>(USER_JSON));
    await expect((await app.fetch(request('/u'))).json()).resolves.toEqual({
      id: 'u1',
      name: 'Ana',
      email: 'ana@example.com',
      passwordHash: 'x$hash',
      address: { city: 'Curitiba' },
      tags: [{ label: 'vip' }],
    });
  });

  it('uses an explicit field list from classify', async () => {
    const user = classify(passthrough<User>(), {}, { fields: ['id', 'name'] });
    await expect((await appFor(user).fetch(request('/u'))).json()).resolves.toEqual({ id: 'u1', name: 'Ana' });
  });

  it('uses the app schemaConverter when the schema has no JSON Schema', async () => {
    const user = passthrough<User>();
    const app = appFor(user, { schemaConverter: () => ({ type: 'object', properties: { id: {} } }) });
    await expect((await app.fetch(request('/u'))).json()).resolves.toEqual({ id: 'u1' });
  });

  it('keeps the value when no field list is known', async () => {
    const body = (await (await appFor(passthrough<User>()).fetch(request('/u'))).json()) as Record<string, unknown>;
    expect(body['internalNote']).toBe('do not leak');
  });

  it("response: 'off' turns stripping off", async () => {
    const body = (await (await appFor(passthrough<User>(USER_JSON), { response: 'off' }).fetch(request('/u'))).json()) as Record<string, unknown>;
    expect(body['internalNote']).toBe('do not leak');
  });

  it("response: 'validate' runs the schema and uses its output", async () => {
    const strict: StandardSchemaV1<unknown, { id: string }> = {
      '~standard': { version: 1, vendor: 'test', validate: (value) => ({ value: { id: (value as { id: string }).id } }) },
    };
    const app = appFor(strict, { response: 'validate' });
    await expect((await app.fetch(request('/u'))).json()).resolves.toEqual({ id: 'u1' });
  });

  it("response: 'validate' turns an invalid response into a 500", async () => {
    const failing: StandardSchemaV1 = {
      '~standard': { version: 1, vendor: 'test', validate: () => ({ issues: [{ message: 'nope', path: ['id'] }] }) },
    };
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await appFor(failing, { response: 'validate', exposeErrors: true }).fetch(request('/u'));
    expect(response.status).toBe(500);
    expect(await response.text()).toContain('GET /u: the 200 response does not match its schema');
    error.mockRestore();
  });

  it('shapes ctx.json calls and only the status the schema declares', async () => {
    const user = passthrough<User>(USER_JSON);
    const app = createApp().register(
      createModule()
        .get('/json', { access: 'public', schema: { response: { 200: user } }, handler: (ctx) => ctx.json(ROW) })
        .get('/other', { access: 'public', schema: { response: { 200: user } }, handler: (ctx) => ctx.status(202).json(ROW) }),
    );
    expect(await (await app.fetch(request('/json'))).json()).not.toHaveProperty('internalNote');
    expect(await (await app.fetch(request('/other'))).json()).toHaveProperty('internalNote');
  });
});

describe('secret fields', () => {
  const user = () => classify(passthrough<User>(USER_JSON), { email: 'pii', passwordHash: 'secret', 'tags.internal': 'secret' });

  it('removes a secret field and logs in production', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const body = (await (await appFor(user()).fetch(request('/u'))).json()) as Record<string, unknown>;
    expect(body).not.toHaveProperty('passwordHash');
    expect(body['email']).toBe('ana@example.com');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('GET /u: removed secret field "passwordHash" from the 200 response'));
    warn.mockRestore();
  });

  it('removes secrets even with response: off and does not mutate the handler value', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const row = structuredClone(ROW);
    const app = createApp({ response: 'off' }).register(
      createModule().get('/', { access: 'public', schema: { response: { 200: user() } }, handler: () => row }),
    );
    const body = (await (await app.fetch(request('/'))).json()) as { passwordHash?: string; tags: { internal?: string }[] };
    expect(body.passwordHash).toBeUndefined();
    expect(body.tags[0]?.internal).toBeUndefined();
    expect(row.passwordHash).toBe('x$hash');
    warn.mockRestore();
  });

  it('fails the request in dev', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await appFor(user(), { dev: true, exposeErrors: true }).fetch(request('/u'));
    expect(response.status).toBe(500);
    expect(await response.text()).toContain('secret field \\"passwordHash\\"');
    error.mockRestore();
  });
});

describe('routeDataClasses', () => {
  it('returns the class paths of every slot of a route', () => {
    const body = classify(passthrough<{ cpf: string; diagnosis: string }>(), { cpf: 'pii', diagnosis: 'health' });
    const app = createApp().register(
      createModule().post('/p', {
        access: 'public',
        schema: { body, response: { 201: classify(passthrough<User>(), { email: 'pii' }) } },
        handler: () => undefined,
      }),
    );
    const route = app.routes[0];
    expect(route && routeDataClasses(route)).toEqual({
      body: { pii: ['cpf'], health: ['diagnosis'] },
      response: { 201: { pii: ['email'] } },
    });
    expect(route?.meta.dataClasses).toEqual(route && routeDataClasses(route));
  });
});

describe('compileResponseShaper and toJSON', () => {
  it('cuts the result of toJSON and keeps primitive results such as a Date', async () => {
    const { compileResponseShaper } = await import('../data-classes.js');
    const schema: StandardSchemaV1 = {
      '~standard': {
        version: 1,
        vendor: 'test',
        validate: (value) => ({ value }),
        jsonSchema: { output: () => ({ type: 'object', properties: { user: { type: 'object', properties: { name: { type: 'string' } } }, at: { type: 'string' } } }) },
      } as StandardSchemaV1['~standard'],
    };
    const shape = compileResponseShaper({ 200: schema }, { mode: 'strip', converter: undefined, dev: false, label: 'GET /t' });
    const at = new Date(0);
    const result = shape?.({ user: { toJSON: () => ({ name: 'Ada', token: 'LEAK' }) }, at }, 200);
    expect(result).toEqual({ user: { name: 'Ada' }, at });
  });
});
