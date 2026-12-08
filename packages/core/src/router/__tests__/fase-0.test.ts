import { describe, expect, it } from 'vitest';
import { RadixRouter } from '../radix.js';

describe('RadixRouter — Fase 0 fixes', () => {
  it('falls back from HEAD to GET when the HEAD tree has no match for the path', () => {
    const router = new RadixRouter<string>();
    router.insert('HEAD', '/only-head', 'head');
    router.insert('GET', '/page', 'page');
    expect(router.match('HEAD', '/page')?.value).toBe('page');
    expect(router.match('HEAD', '/only-head')?.value).toBe('head');
  });

  it('matches a wildcard route on its bare prefix with an empty value', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/files/*path', 'files');
    expect(router.match('GET', '/files')?.params).toEqual({ path: '' });
    router.insert('GET', '/files', 'exact');
    expect(router.match('GET', '/files')?.value).toBe('exact');
  });

  it('keeps %2F encoded in a wildcard value (no ../ from encoded slashes)', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/files/*', 'files');
    router.insert('GET', '/users/:id', 'user');
    const state = router.createState();
    expect(router.matchInto('GET', '/files/a%20b/..%2Fetc%2fx', state)).toBe(true);
    expect(state.params()).toEqual({ '*': 'a b/..%2Fetc%2Fx' });
    expect(state.param('*')).toBe('a b/..%2Fetc%2Fx');
    expect(state.rawParam('*')).toBe('a%20b/..%2Fetc%2fx');
    // Cached hit keeps the same decoding.
    expect(router.match('GET', '/files/a%20b/..%2Fetc%2fx')?.params).toEqual({ '*': 'a b/..%2Fetc%2Fx' });
    // Named params keep %2F encoded too.
    expect(router.match('GET', '/users/a%2Fb')?.params).toEqual({ id: 'a%2Fb' });
  });

  it('does not cache paths longer than 256 characters', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/a/*', 'a');
    const long = '/a/' + 'x'.repeat(300);
    expect(router.match('GET', long)?.value).toBe('a');
    expect(router.match('GET', long)?.value).toBe('a');
    expect(router.cacheStats.hits).toBe(0);
    router.match('GET', '/a/short');
    router.match('GET', '/a/short');
    expect(router.cacheStats.hits).toBe(1);
  });

  it('lists the methods that match a path', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/items/:id', 'get');
    router.insert('DELETE', '/items/:id', 'delete');
    router.insert('POST', '/items', 'post');
    expect(router.allowedMethods('/items/1')).toEqual(['GET', 'DELETE']);
    expect(router.allowedMethods('/nope')).toEqual([]);
  });
});
