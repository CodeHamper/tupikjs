import { describe, expect, it } from 'vitest';
import { generateOpenApiDocument } from '../index.js';
import type { OpenApiOperation } from '../index.js';
import { secureApp, signupSchema } from './fixtures.js';

const bearer = { bearer: { type: 'http' as const, scheme: 'bearer' } };

function operation(doc: ReturnType<typeof generateOpenApiDocument>, path: string, method: 'get' | 'post' | 'put' | 'delete'): OpenApiOperation {
  const op = doc.paths[path]?.[method];
  if (op === undefined) throw new Error(`missing ${method} ${path}`);
  return op;
}

describe('@tupik/openapi — security from route access', () => {
  const doc = generateOpenApiDocument(secureApp(), { securitySchemes: bearer });

  it('derives security per auth level from the configured scheme', () => {
    expect(operation(doc, '/accounts', 'post').security).toEqual([]);
    expect(operation(doc, '/notes', 'get').security).toEqual([{ bearer: [] }]);
    expect(operation(doc, '/notes/{id}', 'get').security).toEqual([{ bearer: [] }]);
    expect(operation(doc, '/notes/{id}', 'delete').security).toEqual([{ bearer: [] }]);
    expect(operation(doc, '/feed', 'get').security).toEqual([{}, { bearer: [] }]);
  });

  it('marks every operation with x-access', () => {
    expect(operation(doc, '/accounts', 'post')['x-access']).toBe('public');
    expect(operation(doc, '/notes', 'get')['x-access']).toBe('authenticated');
    expect(operation(doc, '/notes/{id}', 'get')['x-access']).toBe('owner');
    expect(operation(doc, '/notes/{id}', 'delete')['x-access']).toBe('policy');
  });

  it('uses securityScheme to pick one of several schemes, and routeSecurity overrides what access derives', () => {
    const custom = generateOpenApiDocument(secureApp(), {
      securitySchemes: { ...bearer, cookie: { type: 'apiKey', name: 'sid', in: 'cookie' } },
      securityScheme: 'cookie',
      routeSecurity: (route) => (route.path === '/notes' ? [{ bearer: ['notes:read'] }] : undefined),
    });
    expect(operation(custom, '/notes/{id}', 'get').security).toEqual([{ cookie: [] }]);
    expect(operation(custom, '/notes', 'get').security).toEqual([{ bearer: ['notes:read'] }]);
  });

  it('emits no security without a scheme (x-access still documents the rule)', () => {
    const bare = generateOpenApiDocument(secureApp());
    expect(operation(bare, '/notes', 'get')).not.toHaveProperty('security');
    expect(operation(bare, '/notes', 'get')['x-access']).toBe('authenticated');
  });

  it('never lets routeSecurity add a requirement to a public route', () => {
    const custom = generateOpenApiDocument(secureApp(), {
      securitySchemes: bearer,
      routeSecurity: () => [{ bearer: ['admin'] }],
    });
    expect(operation(custom, '/accounts', 'post').security).toEqual([]);
    expect(operation(custom, '/notes', 'get').security).toEqual([{ bearer: ['admin'] }]);
  });

  it('throws when routes need a principal, there are several schemes and none was chosen', () => {
    const schemes = { ...bearer, cookie: { type: 'apiKey' as const, name: 'sid', in: 'cookie' as const } };
    expect(() => generateOpenApiDocument(secureApp(), { securitySchemes: schemes })).toThrow(
      /GET \/notes needs a principal and securitySchemes has several entries \(bearer, cookie\): set securityScheme/,
    );
  });

  it('names the access of an optional route in the error', () => {
    const schemes = { ...bearer, cookie: { type: 'apiKey' as const, name: 'sid', in: 'cookie' as const } };
    const optional = { routes: secureApp().routes.filter((route) => route.path === '/feed') };
    expect(() => generateOpenApiDocument(optional, { securitySchemes: schemes })).toThrow(
      /GET \/feed takes its security from its access and securitySchemes has several entries/,
    );
  });

  it('lets routes inherit the document-level security when there are several schemes and none was chosen', () => {
    const schemes = { ...bearer, cookie: { type: 'apiKey' as const, name: 'sid', in: 'cookie' as const } };
    const global = [{ bearer: [] }, { cookie: [] }];
    const inherited = generateOpenApiDocument(secureApp(), { securitySchemes: schemes, security: global });
    expect(inherited.security).toEqual(global);
    expect(operation(inherited, '/notes', 'get').security).toBeUndefined();
    expect(operation(inherited, '/notes/{id}', 'delete').security).toBeUndefined();
    expect(operation(inherited, '/feed', 'get').security).toBeUndefined();
    expect(operation(inherited, '/accounts', 'post').security).toEqual([]);
    // routeSecurity still states the security of the routes it covers.
    const stated = generateOpenApiDocument(secureApp(), {
      securitySchemes: schemes,
      security: global,
      routeSecurity: (route) => (route.path === '/notes' ? [{ cookie: [] }] : undefined),
    });
    expect(operation(stated, '/notes', 'get').security).toEqual([{ cookie: [] }]);
    expect(operation(stated, '/feed', 'get').security).toBeUndefined();
  });

  it('keeps deriving from the only scheme when the document also has security', () => {
    const withGlobal = generateOpenApiDocument(secureApp(), { securitySchemes: bearer, security: [{ bearer: [] }] });
    expect(operation(withGlobal, '/notes', 'get').security).toEqual([{ bearer: [] }]);
    expect(operation(withGlobal, '/feed', 'get').security).toEqual([{}, { bearer: [] }]);
  });

  it('leaves routes without security when there is no scheme at all', () => {
    const none = generateOpenApiDocument(secureApp());
    expect(operation(none, '/notes', 'get').security).toBeUndefined();
    expect(operation(none, '/accounts', 'post').security).toEqual([]);
  });

  it('accepts several schemes without securityScheme when no route takes its security from access', async () => {
    const { createApp, createModule } = await import('@tupik/core');
    const schemes = { ...bearer, cookie: { type: 'apiKey' as const, name: 'sid', in: 'cookie' as const } };
    const publicOnly = createApp().register(createModule().get('/health', { access: 'public', handler: () => ({}) }));
    expect(operation(generateOpenApiDocument(publicOnly, { securitySchemes: schemes }), '/health', 'get').security).toEqual([]);
    // Every route that needs a principal states its security: nothing is left to derive.
    const stated = generateOpenApiDocument(secureApp(), { securitySchemes: schemes, routeSecurity: () => [{ cookie: [] }] });
    expect(operation(stated, '/notes', 'get').security).toEqual([{ cookie: [] }]);
    expect(operation(stated, '/accounts', 'post').security).toEqual([]);
  });

  it('rejects an unknown securityScheme', () => {
    expect(() => generateOpenApiDocument(secureApp(), { securitySchemes: bearer, securityScheme: 'nope' })).toThrow(/securityScheme "nope"/);
  });
});

describe('@tupik/openapi — x-data-class', () => {
  const doc = generateOpenApiDocument(secureApp());

  it('annotates classified request and response fields (nested and through arrays)', () => {
    const body = operation(doc, '/accounts', 'post').requestBody?.content['application/json']?.schema as { properties: Record<string, Record<string, unknown>> };
    expect(body.properties['email']?.['x-data-class']).toBe('pii');
    expect(body.properties['password']?.['x-data-class']).toBe('secret');

    const response = operation(doc, '/notes/{id}', 'get').responses['200'] as { content: { 'application/json': { schema: { properties: Record<string, { properties?: Record<string, Record<string, unknown>>; items?: { properties: Record<string, Record<string, unknown>> } }> } } } };
    const properties = response.content['application/json'].schema.properties;
    expect(properties['profile']?.properties?.['diagnosis']?.['x-data-class']).toBe('health');
    expect(properties['tokens']?.items?.properties['value']?.['x-data-class']).toBe('secret');
    expect(properties['id']).not.toHaveProperty('x-data-class');
  });

  it('drops default and example values of secret fields, so a secret never lands in the document', async () => {
    const { classify, createApp, createModule } = await import('@tupik/core');
    const { typedSchema } = await import('./fixtures.js');
    const keySchema = classify(typedSchema<{ apiKey: string; name: string }>({
      type: 'object',
      properties: {
        apiKey: { type: 'string', default: 'sk_live_abc', examples: ['sk_live_xyz'], example: 'sk_live_old' },
        name: { type: 'string', default: 'main' },
      },
    }), { apiKey: 'secret' });
    const app = createApp().register(createModule().post('/keys', { access: 'public', schema: { body: keySchema }, handler: () => ({}) }));
    const body = operation(generateOpenApiDocument(app), '/keys', 'post').requestBody?.content['application/json']?.schema as { properties: Record<string, Record<string, unknown>> };
    expect(body.properties['apiKey']).toEqual({ type: 'string', 'x-data-class': 'secret' });
    expect(body.properties['name']).toEqual({ type: 'string', default: 'main' });
    expect(JSON.stringify(body)).not.toContain('sk_live');
  });

  it('does not mutate the schema-provided JSON Schema', () => {
    generateOpenApiDocument(secureApp());
    expect(signupSchema.jsonSchema?.['properties']).toEqual({ email: { type: 'string' }, password: { type: 'string' } });
  });
});

describe('@tupik/openapi — error responses from the catalog and the access rule', () => {
  const doc = generateOpenApiDocument(secureApp());

  function problem(op: OpenApiOperation, status: string): { description: string; codes: unknown } {
    const response = op.responses[status] as { description: string; content: { 'application/problem+json': { schema: { properties: { code: { enum?: string[] } } } } } } | undefined;
    if (response === undefined) throw new Error(`missing ${status}`);
    return { description: response.description, codes: response.content['application/problem+json'].schema.properties.code.enum };
  }

  it('groups declared errors by status with a code enum', () => {
    const op = operation(doc, '/accounts', 'post');
    expect(problem(op, '409')).toEqual({ description: 'E-mail already registered', codes: ['EMAIL_TAKEN'] });
    expect(problem(op, '429')).toEqual({ description: 'Quota exceeded', codes: ['QUOTA'] });
    expect(op.responses).not.toHaveProperty('401');
  });

  it('adds the denials of the access rule', () => {
    expect(problem(operation(doc, '/notes', 'get'), '401').codes).toEqual(['UNAUTHORIZED']);
    const owner = operation(doc, '/notes/{id}', 'get');
    expect(problem(owner, '404').codes).toEqual(['NOT_FOUND']);
    expect(problem(owner, '409').codes).toEqual(['BAD_STATE']);
    expect(problem(operation(doc, '/notes/{id}', 'delete'), '403').codes).toEqual(['FORBIDDEN']);
    expect(operation(doc, '/feed', 'get').responses).not.toHaveProperty('401');
  });

  it('keeps an explicitly declared response schema for the same status', async () => {
    const { createApp, createModule, defineErrors } = await import('@tupik/core');
    const { fakeSchema } = await import('./fixtures.js');
    const catalog = defineErrors({ GONE: { status: 410, title: 'Gone' } });
    const app = createApp().register(createModule().get('/x', {
      access: 'public',
      errors: [catalog.GONE],
      schema: { response: { 200: fakeSchema({ type: 'object' }), 410: fakeSchema({ type: 'object', title: 'custom' }) } },
      handler: () => ({}),
    }));
    const op = operation(generateOpenApiDocument(app), '/x', 'get');
    expect(op.responses['410']).toEqual({ description: 'Response 410', content: { 'application/json': { schema: { type: 'object', title: 'custom' } } } });
  });
});

describe('@tupik/openapi — Standard JSON Schema', () => {
  it('reads ~standard.jsonSchema (input for requests, output for responses) without a converter', async () => {
    const { createApp, createModule } = await import('@tupik/core');
    const directions: string[] = [];
    const schema = {
      '~standard': {
        version: 1 as const,
        vendor: 'std',
        validate: (value: unknown) => ({ value }),
        jsonSchema: {
          input: () => { directions.push('input'); return { type: 'object', properties: { q: { type: 'string' } } }; },
          output: () => { directions.push('output'); return { type: 'object', properties: { ok: { type: 'boolean' } } }; },
        },
      },
    };
    const app = createApp().register(createModule().post('/s', { access: 'public', schema: { body: schema, response: { 200: schema } }, handler: () => ({ ok: true }) }));
    const op = operation(generateOpenApiDocument(app), '/s', 'post');
    expect(op.requestBody?.content['application/json']?.schema).toEqual({ type: 'object', properties: { q: { type: 'string' } } });
    expect(directions).toContain('output');
  });
});
