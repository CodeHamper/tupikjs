import { describe, expect, it } from 'vitest';
import { HttpError } from '../errors.js';

describe('HttpError status validation', () => {
  it.each([200, 203, 299, 301, 404, 500, 599])('accepts status %s', (status) => {
    expect(new HttpError('x', { status }).status).toBe(status);
  });

  it('defaults to 500', () => {
    expect(new HttpError('x').status).toBe(500);
  });

  it.each([199, 600, 0, -1, 404.5, Number.NaN, Number.POSITIVE_INFINITY, 204, 205, 304])(
    'rejects status %s with a RangeError at construction',
    (status) => {
      expect(() => new HttpError('x', { status })).toThrow(RangeError);
    },
  );

  it('keeps the factories valid', () => {
    expect(HttpError.notFound().status).toBe(404);
    expect(HttpError.badRequest().status).toBe(400);
  });
});
