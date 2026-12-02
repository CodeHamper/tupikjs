import { describe, expect, it } from 'vitest';
import { createApp, createModule } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { generateOpenApiDocument } from '../index.js';

type JsonSchemaCarrier = StandardSchemaV1 & { jsonSchema?: Record<string, unknown> };

function fakeSchema(jsonSchema?: Record<string, unknown>): JsonSchemaCarrier {
  const base: StandardSchemaV1 = { '~standard': { version: 1, vendor: 'test', validate: (value: unknown) => ({ value }) } };
  return jsonSchema === undefined ? base : { ...base, jsonSchema };
}

describe('@tupik/openapi', () => {
  it('emits an OpenAPI 3.1 document from app routes', () => {
    const app = createApp();
    app.register(createModule('/users').access('public').get('/:id', { handler: (ctx) => ctx.text('ok') }));
    const doc = generateOpenApiDocument(app, { info: { title: 'Tupik', version: '1.0.0' } });
    expect(doc.openapi).toBe('3.1.0');
    expect(doc.info).toEqual({ title: 'Tupik', version: '1.0.0' });
    expect(Object.keys(doc.paths)).toContain('/users/{id}');
    expect(doc.paths['/users/{id}']?.get).toBeDefined();
  });

  it('maps methods and adds a required path parameter', () => {
    const app = createApp();
    app.register(createModule().access('public').post('/items/:itemId', { handler: (ctx) => ctx.text('ok') }));
    const doc = generateOpenApiDocument(app);
    const post = doc.paths['/items/{itemId}']?.post;
    expect(post).toBeDefined();
    expect(doc.paths['/items/{itemId}']?.get).toBeUndefined();
    const params = post?.parameters ?? [];
    expect(params.some((p) => p.name === 'itemId' && p.in === 'path' && p.required === true)).toBe(true);
  });

  it('includes requestBody when a body schema is present', () => {
    const app = createApp();
    app.register(createModule().access('public').post('/echo', { schema: { body: fakeSchema({ type: 'object' }) }, handler: (ctx) => ctx.text('ok') }));
    const doc = generateOpenApiDocument(app);
    const post = doc.paths['/echo']?.post;
    expect(post?.requestBody?.content['application/json']?.schema).toEqual({ type: 'object' });
  });

  it('supports a custom schemaConverter', () => {
    const app = createApp();
    app.register(createModule().access('public').post('/x', { schema: { body: fakeSchema() }, handler: (ctx) => ctx.text('ok') }));
    const doc = generateOpenApiDocument(app, { schemaConverter: () => ({ type: 'string' }) });
    const post = doc.paths['/x']?.post;
    expect(post?.requestBody?.content['application/json']?.schema).toEqual({ type: 'string' });
  });

  it('adds a 400 response when a body schema is present', () => {
    const app = createApp();
    app.register(createModule().access('public').post('/v', { schema: { body: fakeSchema({ type: 'object' }) }, handler: (ctx) => ctx.text('ok') }));
    const doc = generateOpenApiDocument(app);
    const post = doc.paths['/v']?.post;
    expect(post?.responses?.['200']).toBeDefined();
    expect(post?.responses?.['400']).toBeDefined();
  });

  it('emits one response per declared schema.response status, converted', () => {
    const created = fakeSchema({ type: 'object', properties: { id: { type: 'string' } } });
    const invalid = fakeSchema({ type: 'object', properties: { code: { type: 'string' } } });
    const app = createApp();
    app.register(createModule().access('public').post('/users', {
      schema: { body: fakeSchema({ type: 'object' }), response: { 201: created, 400: invalid } },
      handler: (ctx) => ctx.text('ok'),
    }));
    const responses = generateOpenApiDocument(app).paths['/users']?.post?.responses ?? {};
    expect(Object.keys(responses).sort()).toEqual(['201', '400']);
    expect(responses['201']).toEqual({
      description: 'Created',
      content: { 'application/json': { schema: { type: 'object', properties: { id: { type: 'string' } } } } },
    });
    // The explicit 400 schema wins over the default validation-error response.
    expect(responses['400']).toEqual({
      description: 'Bad Request',
      content: { 'application/json': { schema: { type: 'object', properties: { code: { type: 'string' } } } } },
    });
  });

  it('runs the schemaConverter on every declared response and keeps 204 bodiless', () => {
    const app = createApp();
    app.register(createModule().access('public').delete('/users/:id', {
      schema: { response: { 200: fakeSchema(), 204: fakeSchema(), 404: fakeSchema() } },
      handler: () => undefined,
    }));
    const seen: unknown[] = [];
    const doc = generateOpenApiDocument(app, {
      schemaConverter: (schema) => {
        seen.push(schema);
        return { type: 'string' };
      },
    });
    const responses = doc.paths['/users/{id}']?.delete?.responses ?? {};
    expect(responses['200']).toEqual({ description: 'OK', content: { 'application/json': { schema: { type: 'string' } } } });
    expect(responses['204']).toEqual({ description: 'No Content' });
    expect(responses['404']).toEqual({ description: 'Not Found', content: { 'application/json': { schema: { type: 'string' } } } });
    expect(seen).toHaveLength(2);
  });

  it('keeps the default 200 when schema.response declares no success status', () => {
    const app = createApp();
    app.register(createModule().access('public').get('/x', { schema: { response: { 404: fakeSchema({ type: 'null' }) } }, handler: (ctx) => ctx.text('ok') }));
    const responses = generateOpenApiDocument(app).paths['/x']?.get?.responses ?? {};
    expect(responses['200']).toEqual({ description: 'Successful response' });
    expect(responses['404']).toEqual({ description: 'Not Found', content: { 'application/json': { schema: { type: 'null' } } } });
  });
});
