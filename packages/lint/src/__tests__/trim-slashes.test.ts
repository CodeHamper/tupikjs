import { describe, expect, it } from 'vitest';
import { trimTrailingSlashes } from '../lint.js';

describe('trimTrailingSlashes', () => {
  it('drops only the trailing slashes', () => {
    expect(trimTrailingSlashes('src/')).toBe('src');
    expect(trimTrailingSlashes('src///')).toBe('src');
    expect(trimTrailingSlashes('/a//b/')).toBe('/a//b');
    expect(trimTrailingSlashes('src\\')).toBe('src\\');
    expect(trimTrailingSlashes('src')).toBe('src');
  });

  it('handles the empty string, a single slash and only slashes', () => {
    expect(trimTrailingSlashes('')).toBe('');
    expect(trimTrailingSlashes('/')).toBe('');
    expect(trimTrailingSlashes('////')).toBe('');
  });

  it('trims a pattern with 100k trailing slashes', () => {
    expect(trimTrailingSlashes(`src${'/'.repeat(100_000)}`)).toBe('src');
    expect(trimTrailingSlashes(`${'/'.repeat(100_000)}x${'/'.repeat(100_000)}`)).toBe(`${'/'.repeat(100_000)}x`);
    expect(trimTrailingSlashes('/'.repeat(200_000))).toBe('');
  });
});
