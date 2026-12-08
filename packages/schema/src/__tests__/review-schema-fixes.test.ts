import { describe, expect, it } from 'vitest';
import { compileSerializer } from '../compiler.js';

describe('compiled serializer follows JSON.stringify for undefined values', () => {
  it('omits an object property whose value is undefined under a null shape', () => {
    const serialize = compileSerializer({
      type: 'object',
      properties: { note: { type: 'null' }, id: { type: 'number' } },
    });

    expect(serialize({ id: 1 })).toBe(JSON.stringify({ id: 1, note: undefined }));
  });

  it('still renders a null shape as null when the value is null', () => {
    const serialize = compileSerializer({ type: 'object', properties: { note: { type: 'null' } } });

    expect(serialize({ note: null })).toBe('{"note":null}');
  });
});

describe('compiled serializer with an object shape', () => {
  it('does not encode an array as an object', () => {
    const serialize = compileSerializer({ type: 'object', properties: { id: { type: 'number' } } });

    expect(serialize([1, 2])).toBe('[1,2]');
  });
});
