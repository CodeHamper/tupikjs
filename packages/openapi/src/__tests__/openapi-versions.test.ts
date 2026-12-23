import { readFileSync } from 'node:fs';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { classify, createApp, createModule, defineErrors } from '@tupik/core';
import type { StandardSchemaV1 } from '@tupik/core';
import { generateOpenApiDocument } from '../index.js';
import type { GenerateOpenApiOptions, OpenApiDocument, OpenApiRouteInfo } from '../index.js';

/** Checks a document against the JSON Schema the specification publishes (`oas/<version>.json`, its `$id` says which). */
function officialErrors(version: '3.1' | '3.2', document: unknown): unknown[] {
  const ajv = new Ajv2020({ strict: false, allErrors: true, validateFormats: false });
  // ajv resolves `#meta` to the root of the file; its only anchor in this file is `$defs/schema`.
  const text = readFileSync(new URL(`./oas/${version}.json`, import.meta.url), 'utf8').replaceAll('"$dynamicRef": "#meta"', '"$ref": "#/$defs/schema"');
  const validate = ajv.compile(JSON.parse(text) as object);
  return validate(document) ? [] : (validate.errors ?? []);
}

function schema(jsonSchema: Record<string, unknown>): StandardSchemaV1 & { jsonSchema: Record<string, unknown> } {
  return { jsonSchema, '~standard': { version: 1, vendor: 'test', validate: (value: unknown) => ({ value }) } };
}

const Message = classify(schema({ type: 'object', properties: { text: { type: 'string' }, author: { type: 'string' } } }), { author: 'pii' });
const errors = defineErrors({ ROOM_FULL: { status: 409, title: 'The room is full' } });

/** One route per thing the generator can write: parameters, body, responses, errors, security, wildcard, stream. */
const app = createApp({ authenticate: () => null }).register(
  createModule('/rooms')
    .get('/:id', { access: 'authenticated', schema: { params: schema({ type: 'object', properties: { id: { type: 'integer' } } }), query: schema({ type: 'object', properties: { page: { type: 'integer' } } }), response: { 200: Message } }, handler: () => ({}) })
    .post('/', { access: 'public', schema: { body: Message, response: { 201: Message, 204: Message } }, errors: [errors.ROOM_FULL], handler: () => ({}) })
    .get('/:id/events', { access: 'authenticated', handler: () => new Response('') })
    .get('/files/*path', { access: 'public', handler: () => ({}) }),
);

const options = {
  info: { title: 'Rooms', version: '1.0.0' },
  securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } },
  eventStream: (route: OpenApiRouteInfo) => (route.path.endsWith('/events') ? Message : undefined),
} satisfies GenerateOpenApiOptions;

const eventsOf = (doc: Pick<OpenApiDocument, 'paths'>) => doc.paths['/rooms/{id}/events']?.get?.responses['200'];

describe('generateOpenApiDocument: versions', () => {
  it('writes 3.1.0 by default, valid against the official schema', () => {
    const doc = generateOpenApiDocument(app, options);
    expect(doc.openapi).toBe('3.1.0');
    expect(officialErrors('3.1', doc)).toEqual([]);
    expect(generateOpenApiDocument(app, { ...options, openapiVersion: '3.1.0' })).toEqual(doc);
  });

  it('writes 3.2.0 on request, valid against the official schema', () => {
    const doc = generateOpenApiDocument(app, { ...options, openapiVersion: '3.2.0' });
    expect(doc.openapi).toBe('3.2.0');
    expect(officialErrors('3.2', doc)).toEqual([]);
  });

  it('changes only the version and the event streams between the two', () => {
    const { openapi: _a, ...before } = generateOpenApiDocument(app, { ...options, eventStream: () => undefined });
    const { openapi: _b, ...after } = generateOpenApiDocument(app, { ...options, eventStream: () => undefined, openapiVersion: '3.2.0' });
    expect(after).toEqual(before);
  });

  it('keeps the default document type at 3.1.0', () => {
    expectTypeOf(generateOpenApiDocument(app)).toEqualTypeOf<OpenApiDocument>();
    expectTypeOf(generateOpenApiDocument(app, options).openapi).toEqualTypeOf<'3.1.0'>();
    expectTypeOf(generateOpenApiDocument(app, { openapiVersion: '3.2.0' }).openapi).toEqualTypeOf<'3.2.0'>();
  });

  it('is checked by a schema that refuses a wrong document', () => {
    const doc = generateOpenApiDocument(app, { ...options, openapiVersion: '3.2.0' });
    expect(officialErrors('3.1', doc)).not.toEqual([]);
    expect(officialErrors('3.2', { ...doc, info: {} })).not.toEqual([]);
  });
});

describe('generateOpenApiDocument: Server-Sent Events', () => {
  it('describes each event in 3.2, with the data classes of its JSON', () => {
    expect(eventsOf(generateOpenApiDocument(app, { ...options, openapiVersion: '3.2.0' }))).toEqual({
      description: 'Server-Sent Events',
      content: {
        'text/event-stream': {
          itemSchema: {
            type: 'object',
            required: ['data'],
            properties: {
              data: {
                type: 'string',
                contentMediaType: 'application/json',
                contentSchema: { type: 'object', properties: { text: { type: 'string' }, author: { type: 'string', 'x-data-class': 'pii' } } },
              },
              event: { type: 'string' },
              id: { type: 'string' },
              retry: { type: 'integer', minimum: 0 },
            },
          },
        },
      },
    });
  });

  it('says it is text in 3.1, which has no field for the events', () => {
    expect(eventsOf(generateOpenApiDocument(app, options))).toEqual({ description: 'Server-Sent Events', content: { 'text/event-stream': { schema: { type: 'string' } } } });
  });
});
