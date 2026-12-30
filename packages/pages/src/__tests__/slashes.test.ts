import { describe, expect, it } from 'vitest';
import { trimLeadingSlashes, trimSlashes, trimTrailingSlashes } from '../slashes.js';

const many = '/'.repeat(100_000);

describe('slash trimming', () => {
  it('drops only the leading, only the trailing or both runs of slashes', () => {
    expect(trimLeadingSlashes('//a//b//')).toBe('a//b//');
    expect(trimTrailingSlashes('//a//b//')).toBe('//a//b');
    expect(trimSlashes('//a//b//')).toBe('a//b');
    expect(trimSlashes('a\\b\\')).toBe('a\\b\\');
    expect(trimSlashes('a?b=/')).toBe('a?b=');
    expect(trimSlashes('docs')).toBe('docs');
  });

  it('handles the empty string, a single slash and only slashes', () => {
    for (const trim of [trimLeadingSlashes, trimTrailingSlashes, trimSlashes]) {
      expect(trim('')).toBe('');
      expect(trim('/')).toBe('');
      expect(trim('////')).toBe('');
      expect(trim(many)).toBe('');
    }
  });

  it('trims 100k slashes on either side', () => {
    expect(trimLeadingSlashes(`${many}a${many}`)).toBe(`a${many}`);
    expect(trimTrailingSlashes(`${many}a${many}`)).toBe(`${many}a`);
    expect(trimSlashes(`${many}a/b${many}`)).toBe('a/b');
    expect(trimSlashes(`${many}a${'/'.repeat(100_001)}b`)).toBe(`a${'/'.repeat(100_001)}b`);
  });
});
