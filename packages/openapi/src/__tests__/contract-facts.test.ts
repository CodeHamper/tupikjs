import { describe, expect, it } from 'vitest';
import type { RouteSchema } from '@tupik/core';
import { diffContracts, parseContractSnapshot, snapshotContract } from '../index.js';
import type { ContractChange, ContractSnapshot } from '../index.js';
import { typedSchema } from './fixtures.js';

type JsonSchema = Record<string, unknown>;

function json(jsonSchema: JsonSchema) {
  return typedSchema<unknown>(jsonSchema);
}

function app(method: string, path: string, schema: RouteSchema): { routes: { method: string; path: string; schema: RouteSchema }[] } {
  return { routes: [{ method, path, schema }] };
}

function snap(method: string, path: string, schema: RouteSchema): ContractSnapshot {
  return snapshotContract(app(method, path, schema));
}

function changesOf(before: ContractSnapshot, after: ContractSnapshot): string[] {
  return diffContracts(before, after).map((c: ContractChange) => `${c.severity} ${c.kind}${c.detail === undefined ? '' : ` ${c.detail}`}`);
}

const objectOf = (properties: JsonSchema, required: string[] = []): JsonSchema => ({ type: 'object', properties, required });

describe('contract facts: required, enums and nested fields', () => {
  it('records required query, params and headers fields with their slot', () => {
    const current = snap('GET', '/search', {
      query: json(objectOf({ q: { type: 'string' }, page: { type: 'integer' } }, ['q'])),
      params: json(objectOf({ id: { type: 'string' } }, ['id'])),
      headers: json(objectOf({ 'x-tenant': { type: 'string' } }, ['x-tenant'])),
    });
    expect(current.routes[0]?.schemas).toEqual({
      query: { fields: ['page', 'q'], required: ['q'], enums: {}, types: { '': ['object'], page: ['integer'], q: ['string'] } },
      params: { fields: ['id'], required: ['id'], enums: {}, types: { '': ['object'], id: ['string'] } },
      headers: { fields: ['x-tenant'], required: ['x-tenant'], enums: {}, types: { '': ['object'], 'x-tenant': ['string'] } },
    });
  });

  it('records nested objects, array items and $ref targets; a recursive $ref is expanded once per branch', () => {
    const tree: JsonSchema = {
      $defs: {
        node: objectOf({ label: { type: 'string' }, children: { type: 'array', items: { $ref: '#/$defs/node' } } }, ['label']),
      },
      ...objectOf({ root: { $ref: '#/$defs/node' }, tags: { type: 'array', items: objectOf({ name: { type: 'string' } }, ['name']) } }, ['root']),
    };
    const facts = snap('POST', '/tree', { body: json(tree) }).routes[0]?.schemas?.['body'];
    expect(facts?.fields).toEqual(['root', 'root.children', 'root.label', 'tags', 'tags[].name']);
    expect(facts?.required).toEqual(['root', 'root.label', 'tags[].name']);
  });

  it('records enum values per path, including inside arrays', () => {
    const current = snap('POST', '/orders', {
      body: json(objectOf({
        kind: { enum: ['b', 'a'] },
        items: { type: 'array', items: objectOf({ unit: { enum: ['kg', 'g'] } }) },
      })),
    });
    expect(current.routes[0]?.schemas?.['body']?.enums).toEqual({ kind: ['"a"', '"b"'], 'items[].unit': ['"g"', '"kg"'] });
  });

  it('does not treat fields of a union branch as required', () => {
    const current = snap('POST', '/u', {
      body: json({ anyOf: [objectOf({ a: { type: 'string' } }, ['a']), objectOf({ b: { type: 'string' } })] }),
    });
    expect(current.routes[0]?.schemas?.['body']?.required).toEqual([]);
    expect(current.routes[0]?.schemas?.['body']?.fields).toEqual(['a', 'b']);
  });

  it('records response fields per status', () => {
    const current = snap('GET', '/me', {
      response: { 200: json(objectOf({ id: { type: 'string' }, role: { enum: ['admin', 'user'] } }, ['id'])) },
    });
    expect(current.routes[0]?.schemas?.['response.200']).toEqual({ fields: ['id', 'role'], required: ['id'], enums: { role: ['"admin"', '"user"'] }, types: { '': ['object'], id: ['string'], role: ['string'] } });
  });

  it('writes version 2 and still reads version 1 baselines', () => {
    expect(snapshotContract(app('GET', '/x', {})).version).toBe(2);
    const v1 = parseContractSnapshot({ version: 1, generatedWith: 'old', routes: [] });
    expect(v1.version).toBe(1);
    expect(() => parseContractSnapshot({ version: 3, routes: [] })).toThrow('unsupported version 3 (expected 1 or 2)');
  });

  it('rejects a malformed schemas block of a baseline', () => {
    const bad = { version: 2, routes: [{ method: 'GET', path: '/x', request: { body: true, query: false, params: false, headers: false }, responses: [], schemas: { body: { fields: 'x', required: [], enums: {} } } }] };
    expect(() => parseContractSnapshot(bad)).toThrow('routes[0] is malformed');
  });
});

describe('contract diff: request and response directions', () => {
  it('reports a new required query parameter as breaking', () => {
    const before = snap('GET', '/search', { query: json(objectOf({ q: { type: 'string' } })) });
    const after = snap('GET', '/search', { query: json(objectOf({ q: { type: 'string' }, page: { type: 'integer' } }, ['page'])) });
    expect(changesOf(before, after)).toContain('breaking required-field-added query.page');
  });

  it('reports a narrowed request enum as breaking', () => {
    const before = snap('POST', '/x', { body: json(objectOf({ kind: { enum: ['a', 'b'] } })) });
    const after = snap('POST', '/x', { body: json(objectOf({ kind: { enum: ['a'] } })) });
    expect(changesOf(before, after)).toEqual(['breaking enum-value-removed body.kind: "b"']);
  });

  it('reports an optional nested field that becomes required as breaking', () => {
    const before = snap('POST', '/x', { body: json(objectOf({ addr: objectOf({ zip: { type: 'string' } }) })) });
    const after = snap('POST', '/x', { body: json(objectOf({ addr: objectOf({ zip: { type: 'string' } }, ['zip']) })) });
    expect(changesOf(before, after)).toEqual(['breaking required-field-added body.addr.zip']);
  });

  it('reports a request field that is removed or added as compatible', () => {
    const before = snap('POST', '/x', { body: json(objectOf({ a: { type: 'string' } })) });
    const after = snap('POST', '/x', { body: json(objectOf({ b: { type: 'string' } })) });
    expect(changesOf(before, after)).toEqual(['compatible field-removed body.a', 'compatible field-added body.b']);
  });

  it('reports a removed response field as breaking', () => {
    const before = snap('GET', '/me', { response: { 200: json(objectOf({ id: { type: 'string' }, email: { type: 'string' } })) } });
    const after = snap('GET', '/me', { response: { 200: json(objectOf({ id: { type: 'string' } })) } });
    expect(changesOf(before, after)).toEqual(['breaking field-removed response.200.email']);
  });

  it('reports an added response enum value as a warning and a removed one as compatible', () => {
    const before = snap('GET', '/me', { response: { 200: json(objectOf({ role: { enum: ['admin', 'user'] } })) } });
    const added = snap('GET', '/me', { response: { 200: json(objectOf({ role: { enum: ['admin', 'user', 'guest'] } })) } });
    const removed = snap('GET', '/me', { response: { 200: json(objectOf({ role: { enum: ['admin'] } })) } });
    expect(changesOf(before, added)).toEqual(['warning enum-value-added response.200.role: "guest"']);
    expect(changesOf(before, removed)).toEqual(['compatible enum-value-removed response.200.role: "user"']);
  });

  it('reports a response field that stops being required as a warning', () => {
    const before = snap('GET', '/me', { response: { 200: json(objectOf({ id: { type: 'string' } }, ['id'])) } });
    const after = snap('GET', '/me', { response: { 200: json(objectOf({ id: { type: 'string' } })) } });
    expect(changesOf(before, after)).toEqual(['warning required-field-removed response.200.id']);
  });

  it('reports a newly added request enum constraint as breaking', () => {
    const before = snap('POST', '/x', { body: json(objectOf({ kind: { type: 'string' } })) });
    const after = snap('POST', '/x', { body: json(objectOf({ kind: { enum: ['a'] } })) });
    expect(changesOf(before, after)).toEqual(['breaking enum-added body.kind']);
  });

  it('does not compare facts that the older baseline lacks', () => {
    const v1: ContractSnapshot = parseContractSnapshot({
      version: 1,
      routes: [{ method: 'GET', path: '/search', request: { body: false, query: true, params: false, headers: false }, responses: [] }],
    });
    const current = snap('GET', '/search', { query: json(objectOf({ page: { type: 'integer' } }, ['page'])) });
    expect(diffContracts(v1, current)).toEqual([]);
  });

  it('does not compare a schema slot that carries no JSON Schema on either side', () => {
    const plain = snapshotContract(app('GET', '/x', { query: typedSchema<unknown>() }));
    const withJson = snap('GET', '/x', { query: json(objectOf({ page: { type: 'integer' } }, ['page'])) });
    expect(diffContracts(plain, withJson).filter((c) => c.kind.startsWith('required') || c.kind.startsWith('field'))).toEqual([]);
  });
});

describe('contract facts: types', () => {
  const typesOf = (jsonSchema: JsonSchema) => snap('POST', '/t', { body: json(jsonSchema) }).routes[0]?.schemas?.['body']?.types;

  it('records the types of nested fields, items, unions, constants and $ref targets', () => {
    expect(typesOf({
      $defs: { money: { type: 'number' }, loop: { $ref: '#/$defs/loop' } },
      ...objectOf({
        price: { $ref: '#/$defs/money' },
        note: { type: ['string', 'null'] },
        code: { anyOf: [{ type: 'string' }, { type: 'integer' }] },
        kind: { const: 'a' },
        level: { enum: [1, 2.5, null, true, 'x', [], {}] },
        both: { allOf: [{ description: 'no type here' }, { type: 'string' }] },
        tags: { type: 'array', items: { type: 'string' } },
        loop: { $ref: '#/$defs/loop' },
        gone: { $ref: '#/$defs/missing' },
      }),
    })).toEqual({
      '': ['object'],
      both: ['string'],
      code: ['integer', 'string'],
      kind: ['string'],
      level: ['array', 'boolean', 'integer', 'null', 'number', 'object', 'string'],
      note: ['null', 'string'],
      price: ['number'],
      tags: ['array'],
      'tags[]': ['string'],
    });
  });

  it('records no type for a field that accepts anything, also in one branch of a union', () => {
    expect(typesOf(objectOf({ any: {}, half: { anyOf: [{ type: 'string' }, {}] } }))).toEqual({ '': ['object'] });
    expect(typesOf({ oneOf: [objectOf({ a: { type: 'string' } }), objectOf({ a: {} }), objectOf({ a: { type: 'integer' } })] })).toEqual({ '': ['object'] });
    expect(typesOf({ oneOf: [objectOf({ a: { type: 'string' } }), objectOf({ a: { type: 'integer' } })] })).toEqual({ '': ['object'], a: ['integer', 'string'] });
  });
});

describe('contract diff: a changed type', () => {
  const change = (slot: 'body' | 'response', before: JsonSchema, after: JsonSchema): string[] => {
    const of = (schema: JsonSchema) => snap('POST', '/t', slot === 'body' ? { body: json(schema) } : { response: { 200: json(schema) } });
    return changesOf(of(before), of(after));
  };
  const a = (type: unknown): JsonSchema => objectOf({ a: { type } });

  it.each<['body' | 'response', unknown, unknown, string[]]>([
    ['body', 'string', 'integer', ['breaking type-changed body.a: string -> integer']],
    ['body', 'number', 'integer', ['breaking type-changed body.a: number -> integer']],
    ['body', ['string', 'null'], 'string', ['breaking type-changed body.a: null|string -> string']],
    ['body', 'integer', 'number', ['compatible type-changed body.a: integer -> number']],
    ['body', 'string', ['string', 'null'], ['compatible type-changed body.a: string -> null|string']],
    ['response', 'string', 'integer', ['breaking type-changed response.200.a: string -> integer']],
    ['response', 'string', ['string', 'null'], ['warning type-changed response.200.a: string -> null|string']],
    ['response', 'integer', 'number', ['warning type-changed response.200.a: integer -> number']],
    ['response', 'number', 'integer', ['compatible type-changed response.200.a: number -> integer']],
    ['response', ['string', 'null'], 'string', ['compatible type-changed response.200.a: null|string -> string']],
    ['response', ['string', 'null'], ['null', 'string'], []],
    ['response', ['integer', 'number'], 'number', []],
  ])('in %s, from %j to %j', (slot, before, after, expected) => {
    expect(change(slot, a(before), a(after))).toEqual(expected);
  });

  it('is reported for array items and for the whole slot', () => {
    const list = (type: string): JsonSchema => objectOf({ ids: { type: 'array', items: { type } } });
    expect(change('response', list('string'), list('integer'))).toEqual(['breaking type-changed response.200.ids[]: string -> integer']);
    expect(change('response', { type: 'string' }, { type: 'array' })).toEqual(['breaking type-changed response.200: string -> array']);
  });

  it('is not compared with a baseline that has no types, and survives a round trip to JSON', () => {
    const before = snap('POST', '/t', { body: json(a('string')) });
    const after = snap('POST', '/t', { body: json(a('integer')) });
    const saved = parseContractSnapshot(JSON.parse(JSON.stringify(before)));
    expect(saved).toEqual(before);
    expect(changesOf(saved, after)).toEqual(['breaking type-changed body.a: string -> integer']);
    for (const facts of Object.values(saved.routes[0]?.schemas ?? {})) delete facts.types;
    expect(changesOf(parseContractSnapshot(JSON.parse(JSON.stringify(saved))), after)).toEqual([]);
  });

  it('refuses a baseline whose types are malformed', () => {
    const saved = JSON.parse(JSON.stringify(snap('POST', '/t', { body: json(a('string')) }))) as { routes: { schemas: { body: { types: unknown } } }[] };
    for (const types of [[], { a: 'string' }, { a: [1] }]) {
      if (saved.routes[0] !== undefined) saved.routes[0].schemas.body.types = types;
      expect(() => parseContractSnapshot(saved)).toThrow('routes[0] is malformed');
    }
  });

  it('takes a new field named like an inherited property', () => {
    expect(change('body', objectOf({}), objectOf({ constructor: { enum: ['x'] } }))).toEqual(['compatible field-added body.constructor', 'breaking enum-added body.constructor']);
  });
});
