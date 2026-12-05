import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import type { RouteSchema, StandardSchemaV1 } from '@tupik/core';
import { diffContracts, formatContractChanges, generateOpenApiDocument, hasBreakingChanges, parseContractSnapshot, snapshotContract } from '../index.js';
import type { ContractChange, OpenApiRouteInfo } from '../index.js';

type JsonSchemaCarrier = StandardSchemaV1 & { jsonSchema?: Record<string, unknown> };

function fakeSchema(jsonSchema?: Record<string, unknown>, vendor = 'test'): JsonSchemaCarrier {
  const base: StandardSchemaV1 = { '~standard': { version: 1, vendor, validate: (value: unknown) => ({ value }) } };
  return jsonSchema === undefined ? base : { ...base, jsonSchema };
}

function appOf(...routes: OpenApiRouteInfo[]): { routes: readonly OpenApiRouteInfo[] } {
  return { routes };
}

function route(method: OpenApiRouteInfo['method'], path: string, schema?: RouteSchema): OpenApiRouteInfo {
  return schema === undefined ? { method, path } : { method, path, schema };
}

afterEach(() => { vi.restoreAllMocks(); });

describe('@tupik/openapi — parameters from schemas (0.18)', () => {
  it('emits query and header parameters with required flags from the schema', () => {
    const query = fakeSchema({ type: 'object', properties: { page: { type: 'integer' }, q: { type: 'string' } }, required: ['q'] });
    const headers = fakeSchema({ type: 'object', properties: { 'x-api-key': { type: 'string' } }, required: ['x-api-key'] });
    const doc = generateOpenApiDocument(appOf(route('GET', '/search', { query, headers })));
    expect(doc.paths['/search']?.get?.parameters).toEqual([
      { name: 'page', in: 'query', required: false, schema: { type: 'integer' } },
      { name: 'q', in: 'query', required: true, schema: { type: 'string' } },
      { name: 'x-api-key', in: 'header', required: true, schema: { type: 'string' } },
    ]);
  });

  it('types path parameters from the params schema, defaulting to string', () => {
    const params = fakeSchema({ type: 'object', properties: { id: { type: 'integer', minimum: 1 } } });
    const doc = generateOpenApiDocument(appOf(route('GET', '/orgs/:org/users/:id', { params })));
    expect(doc.paths['/orgs/{org}/users/{id}']?.get?.parameters).toEqual([
      { name: 'org', in: 'path', required: true, schema: { type: 'string' } },
      { name: 'id', in: 'path', required: true, schema: { type: 'integer', minimum: 1 } },
    ]);
  });
});

describe('@tupik/openapi — missing converter (0.18)', () => {
  it('throws by default when a schema carries no JSON Schema and no converter is set', () => {
    const app = appOf(route('POST', '/users', { body: fakeSchema(undefined, 'zod') }));
    expect(() => generateOpenApiDocument(app)).toThrow(/schemaConverter.*POST \/users|POST \/users.*schemaConverter/s);
  });

  it("warns and emits {} with onMissingConverter: 'warn'", () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const doc = generateOpenApiDocument(appOf(route('POST', '/users', { body: fakeSchema() })), { onMissingConverter: 'warn' });
    expect(doc.paths['/users']?.post?.requestBody?.content['application/json']?.schema).toEqual({});
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe('@tupik/openapi — operationId, tags and security (0.18)', () => {
  it('generates stable, unique operationIds and tags from the first path segment', () => {
    const app = createApp().register(
      createModule('/users').access('public').get('/', { handler: () => [] }).get('/:id', { handler: () => ({}) }).post('/:id/avatar-url', { handler: () => ({}) }),
      createModule().access('public').get('/', { handler: () => 'home' }).get('/files/*', { handler: () => 'f' }),
    );
    const doc = generateOpenApiDocument(app);
    expect(doc.paths['/users']?.get?.operationId).toBe('getUsers');
    expect(doc.paths['/users/{id}']?.get?.operationId).toBe('getUsersById');
    expect(doc.paths['/users/{id}/avatar-url']?.post?.operationId).toBe('postUsersByIdAvatarUrl');
    expect(doc.paths['/']?.get?.operationId).toBe('getRoot');
    expect(doc.paths['/files/*']?.get?.operationId).toBe('getFilesWildcard');
    expect(doc.paths['/users/{id}']?.get?.tags).toEqual(['users']);
    expect(doc.paths['/']?.get?.tags).toBeUndefined();
  });

  it('disambiguates colliding operationIds deterministically', () => {
    const doc = generateOpenApiDocument(appOf(route('GET', '/a-b'), route('GET', '/a_b')));
    expect(doc.paths['/a-b']?.get?.operationId).toBe('getAB');
    expect(doc.paths['/a_b']?.get?.operationId).toBe('getAB_2');
  });

  it('accepts a custom tags function', () => {
    const doc = generateOpenApiDocument(appOf(route('GET', '/api/v1/users')), { tags: (r) => [r.path.split('/')[3] ?? 'misc'] });
    expect(doc.paths['/api/v1/users']?.get?.tags).toEqual(['users']);
  });

  it('emits securitySchemes, document security and per-route security', () => {
    const doc = generateOpenApiDocument(appOf(route('GET', '/health'), route('GET', '/me')), {
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
      security: [{ bearer: [] }],
      routeSecurity: (r) => (r.path === '/health' ? [] : undefined),
    });
    expect(doc.components).toEqual({ securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } });
    expect(doc.security).toEqual([{ bearer: [] }]);
    expect(doc.paths['/health']?.get?.security).toEqual([]);
    expect(doc.paths['/me']?.get).not.toHaveProperty('security');
  });
});

describe('@tupik/openapi — contract severity and security (0.18)', () => {
  const any = fakeSchema();

  it('marks a new 4xx/5xx response as warning, a new 2xx as compatible', () => {
    const prev = snapshotContract(appOf(route('GET', '/a', { response: { 200: any } })));
    const curr = snapshotContract(appOf(route('GET', '/a', { response: { 200: any, 201: any, 409: any, 503: any } })));
    const changes = diffContracts(prev, curr);
    expect(changes.map((c) => `${c.severity}:${c.detail ?? ''}`)).toEqual(['compatible:201', 'warning:409', 'warning:503']);
    expect(hasBreakingChanges(changes)).toBe(false);
    expect(formatContractChanges(changes).split('\n')[1]).toBe('WARNING response-added GET /a (409)');
  });

  it('records security only when a resolver is given and diffs it when the baseline has it', () => {
    const app = appOf(route('GET', '/a'), route('GET', '/b'));
    expect(snapshotContract(app).routes[0]).not.toHaveProperty('security');
    const prev = snapshotContract(app, { security: (r) => (r.path === '/a' ? [] : [{ bearer: [] }]) });
    expect(prev.routes.map((r) => r.security)).toEqual([[], ['bearer']]);
    const curr = snapshotContract(app, { security: (r) => (r.path === '/a' ? [{ bearer: [], apiKey: [] }] : []) });
    const changes: ContractChange[] = diffContracts(prev, curr);
    expect(changes.map((c) => `${c.severity}:${c.kind}:${c.path}:${c.detail ?? ''}`)).toEqual([
      'breaking:security-changed:/a:(none) -> apiKey+bearer',
      'compatible:security-changed:/b:bearer -> (none)',
    ]);
    // A baseline without security data never reports security changes.
    expect(diffContracts(snapshotContract(app), curr)).toEqual([]);
  });

  it('round-trips security through parseContractSnapshot and rejects a malformed value', () => {
    const snap = snapshotContract(appOf(route('GET', '/a')), { security: () => [{ bearer: [] }] });
    expect(parseContractSnapshot(JSON.parse(JSON.stringify(snap))).routes[0]?.security).toEqual(['bearer']);
    const bad = { version: 1, routes: [{ ...snap.routes[0], security: [1] }] };
    expect(() => parseContractSnapshot(bad)).toThrow('routes[0]');
  });
});

describe('@tupik/openapi — wildcards, reserved headers and public routes (review)', () => {
  it('documents a named wildcard as a path parameter', () => {
    const doc = generateOpenApiDocument(appOf(route('GET', '/files/*path', {
      params: fakeSchema({ type: 'object', properties: { path: { type: 'string' } }, required: ['path'] }),
    })));
    expect(doc.paths['/files/*path']).toBeUndefined();
    expect(doc.paths['/files/{path}']?.get?.parameters).toEqual([
      expect.objectContaining({ name: 'path', in: 'path', required: true, schema: { type: 'string' } }),
    ]);
  });

  it('leaves the reserved Accept, Content-Type and Authorization headers out of the parameters', () => {
    const doc = generateOpenApiDocument(appOf(route('GET', '/x', {
      headers: fakeSchema({ type: 'object', properties: { authorization: { type: 'string' }, accept: { type: 'string' }, 'content-type': { type: 'string' }, 'x-trace': { type: 'string' } } }),
    })));
    expect(doc.paths['/x']?.get?.parameters?.map((p) => p.name)).toEqual(['x-trace']);
  });

  it('answers a public route with no security even when the document requires some', () => {
    const app = createApp().register(createModule().access('public').get('/open', { handler: () => 'ok' }));
    const doc = generateOpenApiDocument(app, {
      securitySchemes: { bearer: { type: 'http', scheme: 'bearer' }, key: { type: 'apiKey', name: 'x-key', in: 'header' } },
      security: [{ bearer: [] }],
    });
    expect(doc.paths['/open']?.get?.security).toEqual([]);
  });
});
