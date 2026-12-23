import { describe, expect, it } from 'vitest';
import { pathnameOf } from '../http.js';

describe('pathnameOf of a path-only URL (Bun passes one when the Host header is missing)', () => {
  it('keeps a leading double slash as part of the path, not as an authority', () => {
    expect(pathnameOf('//admin/secret')).toBe('//admin/secret');
  });

  it('does not read a "://" in the query as the start of an authority', () => {
    expect(pathnameOf('/redirect?to=http://example.test/next')).toBe('/redirect');
    expect(pathnameOf('/a?b=c://d/e#f')).toBe('/a');
  });

  it('still resolves dot segments of a path-only URL', () => {
    expect(pathnameOf('/a/../b')).toBe('/b');
  });
});
