import { describe, expect, it } from 'vitest';
import { createContext } from '../context.js';
import { ACCEPTS_LIGHT_RESPONSE, LIGHT_RESPONSE, type LightResponseData } from '../light-response.js';
import type { TupikContext } from '../types.js';

const JSON_TYPE = 'application/json; charset=utf-8';

const context = (light = false): TupikContext =>
  createContext({ req: Object.assign(new Request('http://localhost/'), light && { [ACCEPTS_LIGHT_RESPONSE]: true }), deps: {} });

const light = (response: Response): LightResponseData | undefined => (response as { [LIGHT_RESPONSE]?: LightResponseData })[LIGHT_RESPONSE];

// `JSON.stringify` returns `undefined` for these, not a string.
const UNSERIALIZABLE: ReadonlyArray<readonly [string, unknown]> = [
  ['undefined', undefined],
  ['a symbol', Symbol('x')],
  ['a function', () => 1],
];

describe('ctx.json with a value JSON.stringify leaves undefined', () => {
  it.each(UNSERIALIZABLE)('sends %s as an empty JSON body', async (_name, value) => {
    const response = context().json(value);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe(JSON_TYPE);
    expect(await response.text()).toBe('');
  });

  it.each(UNSERIALIZABLE)('sends %s as a light response when the driver accepts one', async (_name, value) => {
    const response = context(true).json(value);
    expect(light(response)).toEqual({ status: 200, body: '', contentType: JSON_TYPE });
    expect(response.headers.get('content-type')).toBe(JSON_TYPE);
    expect(await response.text()).toBe('');
  });

  it('lets an explicit content type win', async () => {
    for (const isLight of [false, true]) {
      const response = context(isLight).status(201).json(undefined, 'application/vnd.api+json');
      expect(response.status).toBe(201);
      expect(response.headers.get('content-type')).toBe('application/vnd.api+json');
      expect(await response.text()).toBe('');
    }
  });

  it('keeps a header set before json', async () => {
    const response = context(true).header('x-a', '1').json(undefined);
    expect(response.headers.get('x-a')).toBe('1');
    expect(response.headers.get('content-type')).toBe(JSON_TYPE);
    expect(await response.text()).toBe('');
  });

  it('keeps null and the empty string as JSON text', async () => {
    expect(await context().json(null).text()).toBe('null');
    expect(await context().json('').text()).toBe('""');
    expect(light(context(true).json(null))?.body).toBe('null');
  });

  it('still throws for a value JSON.stringify refuses', () => {
    expect(() => context().json(1n)).toThrow(TypeError);
  });

  it('adds no body or content type after a status that carries none', () => {
    for (const isLight of [false, true]) {
      const response = context(isLight).status(204).json(undefined);
      expect(response.status).toBe(204);
      expect(light(response)).toBeUndefined();
      expect(response.body).toBeNull();
      expect(response.headers.get('content-type')).toBeNull();
    }
  });
});
