import { describe, expect, it } from 'vitest';
import type { JsonShape } from '../compiler.js';
import { compileSerializer } from '../compiler.js';

const stringShape: JsonShape = { type: 'string' };
const numberShape: JsonShape = { type: 'number' };
const booleanShape: JsonShape = { type: 'boolean' };
const nullShape: JsonShape = { type: 'null' };
const unknownShape: JsonShape = { type: 'unknown' };

describe('compileSerializer primitives', () => {
  it('serializes strings with JSON escaping', () => {
    const serialize = compileSerializer(stringShape);
    expect(serialize('hello')).toBe('"hello"');
    expect(serialize('a"b\nc')).toBe(JSON.stringify('a"b\nc'));
  });

  it('serializes finite numbers', () => {
    const serialize = compileSerializer(numberShape);
    expect(serialize(42)).toBe('42');
    expect(serialize(1.5)).toBe('1.5');
    expect(serialize(-0)).toBe('0');
    expect(serialize(1e21)).toBe('1e+21');
  });

  it('serializes non-finite numbers as null', () => {
    const serialize = compileSerializer(numberShape);
    expect(serialize(Number.NaN)).toBe('null');
    expect(serialize(Number.POSITIVE_INFINITY)).toBe('null');
    expect(serialize(Number.NEGATIVE_INFINITY)).toBe('null');
  });

  it('serializes booleans', () => {
    const serialize = compileSerializer(booleanShape);
    expect(serialize(true)).toBe('true');
    expect(serialize(false)).toBe('false');
  });

  it('serializes null', () => {
    const serialize = compileSerializer(nullShape);
    expect(serialize(null)).toBe('null');
  });

  it('delegates unknown values to JSON.stringify', () => {
    const serialize = compileSerializer(unknownShape);
    expect(serialize(new Date('2020-01-01T00:00:00.000Z'))).toBe('"2020-01-01T00:00:00.000Z"');
    expect(serialize({ a: 1 })).toBe('{"a":1}');
  });

  it('serializes a top-level undefined as null', () => {
    expect(compileSerializer(unknownShape)(undefined)).toBe('null');
    expect(compileSerializer(stringShape)(undefined)).toBe('null');
  });
});

describe('compileSerializer arrays', () => {
  it('serializes arrays of primitives', () => {
    const serialize = compileSerializer({ type: 'array', items: numberShape });
    expect(serialize([1, 2, 3])).toBe('[1,2,3]');
  });

  it('serializes an empty array', () => {
    const serialize = compileSerializer({ type: 'array', items: stringShape });
    expect(serialize([])).toBe('[]');
  });

  it('serializes undefined and function items as null', () => {
    const serialize = compileSerializer({ type: 'array', items: unknownShape });
    expect(serialize([1, undefined, () => 1, 'x'])).toBe('[1,null,null,"x"]');
  });

  it('serializes nested arrays', () => {
    const serialize = compileSerializer({
      type: 'array',
      items: { type: 'array', items: booleanShape },
    });
    expect(serialize([[true], [false, true]])).toBe('[[true],[false,true]]');
  });

  it('hands a non-array value to JSON.stringify', () => {
    const serialize = compileSerializer({ type: 'array', items: stringShape });
    expect(serialize('nope')).toBe('"nope"');
    expect(serialize(null)).toBe('null');
  });
});

describe('compileSerializer objects', () => {
  const shape: JsonShape = {
    type: 'object',
    properties: {
      id: numberShape,
      name: stringShape,
      active: booleanShape,
      tags: { type: 'array', items: stringShape },
    },
  };

  it('follows the shape property order', () => {
    const serialize = compileSerializer(shape);
    expect(serialize({ active: true, tags: ['a'], name: 'Ada', id: 1 })).toBe(
      '{"id":1,"name":"Ada","active":true,"tags":["a"]}',
    );
  });

  it('omits properties whose value is undefined', () => {
    const serialize = compileSerializer(shape);
    expect(serialize({ id: 1, name: undefined, active: true, tags: [] })).toBe(
      '{"id":1,"active":true,"tags":[]}',
    );
  });

  it('omits properties whose value is a function', () => {
    const serialize = compileSerializer(shape);
    expect(serialize({ id: 1, name: () => 'x', active: false, tags: [] })).toBe(
      '{"id":1,"active":false,"tags":[]}',
    );
  });

  it('serializes null properties', () => {
    const serialize = compileSerializer({ type: 'object', properties: { note: unknownShape } });
    expect(serialize({ note: null })).toBe('{"note":null}');
  });

  it('serializes nested objects', () => {
    const serialize = compileSerializer({
      type: 'object',
      properties: {
        meta: {
          type: 'object',
          properties: { score: numberShape, note: unknownShape },
        },
      },
    });
    expect(serialize({ meta: { note: null, score: 9.5 } })).toBe('{"meta":{"score":9.5,"note":null}}');
  });

  it('serializes empty objects', () => {
    const serialize = compileSerializer({ type: 'object', properties: {} });
    expect(serialize({})).toBe('{}');
    expect(serialize({ ignored: true })).toBe('{}');
  });

  it('hands a non-object value to JSON.stringify', () => {
    const serialize = compileSerializer(shape);
    expect(serialize('nope')).toBe('"nope"');
    expect(serialize(null)).toBe('null');
  });

  it('escapes property names', () => {
    const serialize = compileSerializer({
      type: 'object',
      properties: { 'a"b': stringShape },
    });
    expect(serialize({ 'a"b': 'x' })).toBe('{"a\\"b":"x"}');
  });

  it('matches JSON.stringify for a nested document', () => {
    const documentShape: JsonShape = {
      type: 'object',
      properties: {
        id: numberShape,
        name: stringShape,
        active: booleanShape,
        tags: { type: 'array', items: stringShape },
        meta: {
          type: 'object',
          properties: { score: numberShape, note: unknownShape },
        },
      },
    };
    const value = {
      id: 7,
      name: 'Ada "Lovelace"',
      active: false,
      tags: ['math', 'code'],
      meta: { score: 9.5, note: null },
    };
    expect(compileSerializer(documentShape)(value)).toBe(JSON.stringify(value));
  });
});

describe('compileSerializer composite shapes and omitted values', () => {
  it('omits an undefined object property of a composite shape, as JSON.stringify does', () => {
    const serialize = compileSerializer({
      type: 'object',
      properties: {
        tags: { type: 'array', items: { type: 'string' } },
        address: { type: 'object', properties: { city: { type: 'string' } } },
        ok: { type: 'boolean' },
      },
    });
    expect(serialize({ ok: true })).toBe('{"ok":true}');
    expect(serialize({ tags: undefined, address: undefined, ok: false })).toBe('{"ok":false}');
    expect(serialize({ tags: ['a'], address: { city: undefined }, ok: true })).toBe('{"tags":["a"],"address":{},"ok":true}');
    expect(JSON.parse(serialize({ tags: undefined, address: undefined, ok: true }))).toEqual(JSON.parse(JSON.stringify({ tags: undefined, address: undefined, ok: true })));
  });

  it('still renders an undefined array item as null', () => {
    const serialize = compileSerializer({ type: 'array', items: { type: 'object', properties: { id: { type: 'string' } } } });
    expect(serialize([undefined, { id: 'a' }])).toBe('[null,{"id":"a"}]');
  });

  it('omits a function or symbol property of a composite shape', () => {
    const serialize = compileSerializer({ type: 'object', properties: { list: { type: 'array', items: { type: 'string' } } } });
    expect(serialize({ list: () => 1 })).toBe('{}');
  });
});
