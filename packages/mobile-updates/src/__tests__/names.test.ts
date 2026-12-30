import { describe, expect, it } from 'vitest';
import { trimSlash } from '../names.js';

describe('trimSlash', () => {
  it('drops only the trailing slashes', () => {
    expect(trimSlash('https://updates.acme.test/')).toBe('https://updates.acme.test');
    expect(trimSlash('https://updates.acme.test/v1///')).toBe('https://updates.acme.test/v1');
    expect(trimSlash('https://updates.acme.test/a?b=/')).toBe('https://updates.acme.test/a?b=');
    expect(trimSlash('https://updates.acme.test/a?b=/c')).toBe('https://updates.acme.test/a?b=/c');
    expect(trimSlash('https://updates.acme.test')).toBe('https://updates.acme.test');
  });

  it('handles the empty string, a single slash and only slashes', () => {
    expect(trimSlash('')).toBe('');
    expect(trimSlash('/')).toBe('');
    expect(trimSlash('///')).toBe('');
  });

  it('trims a url with 100k trailing slashes', () => {
    expect(trimSlash(`https://updates.acme.test${'/'.repeat(100_000)}`)).toBe('https://updates.acme.test');
    expect(trimSlash(`${'/'.repeat(100_000)}x${'/'.repeat(100_000)}`)).toBe(`${'/'.repeat(100_000)}x`);
    expect(trimSlash('/'.repeat(200_000))).toBe('');
  });
});
