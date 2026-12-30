import { describe, expect, it } from 'vitest';
import { resolvePath } from '../cli-support.js';

describe('resolvePath', () => {
  it('joins a relative path to cwd without its trailing separators', () => {
    expect(resolvePath('/work', 'app.js')).toBe('/work/app.js');
    expect(resolvePath('/work/', 'app.js')).toBe('/work/app.js');
    expect(resolvePath('C:\\work\\', 'app.js')).toBe('C:\\work/app.js');
    expect(resolvePath('/work/\\/\\', 'app.js')).toBe('/work/app.js');
    expect(resolvePath('/a\\b//c', 'app.js')).toBe('/a\\b//c/app.js');
  });

  it('leaves absolute paths and a missing cwd alone', () => {
    expect(resolvePath(undefined, 'app.js')).toBe('app.js');
    expect(resolvePath('/work', '/abs/app.js')).toBe('/abs/app.js');
    expect(resolvePath('/work', 'C:/abs/app.js')).toBe('C:/abs/app.js');
  });

  it('handles an empty cwd, a single separator and only separators', () => {
    expect(resolvePath('', 'app.js')).toBe('/app.js');
    expect(resolvePath('/', 'app.js')).toBe('/app.js');
    expect(resolvePath('\\', 'app.js')).toBe('/app.js');
    expect(resolvePath('/\\/\\', 'app.js')).toBe('/app.js');
  });

  it('trims a cwd with 100k trailing mixed separators', () => {
    expect(resolvePath(`/work${'/\\'.repeat(50_000)}`, 'app.js')).toBe('/work/app.js');
    expect(resolvePath(`/work${'\\'.repeat(100_000)}`, 'app.js')).toBe('/work/app.js');
    expect(resolvePath(`${'/'.repeat(100_000)}x${'\\/'.repeat(100_000)}`, 'app.js')).toBe(`${'/'.repeat(100_000)}x/app.js`);
    expect(resolvePath('/\\'.repeat(100_000), 'app.js')).toBe('/app.js');
  });
});
