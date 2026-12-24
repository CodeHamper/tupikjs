import { describe, expect, it } from 'vitest';
import { RadixRouter } from '../radix.js';

// Edge cases that mutation testing showed were not pinned by any test: registration guards, the path length
// limit of the cache, the second-chance eviction, `remove` of routes that were never inserted, and what a
// lookup exposes after a branch backtracked.

describe('RadixRouter — registration guards', () => {
  it('rejects a cache size that is negative or not an integer', () => {
    expect(() => new RadixRouter({ cacheSize: -1 })).toThrow(/non-negative integer/);
    expect(() => new RadixRouter({ cacheSize: 1.5 })).toThrow(RangeError);
    expect(() => new RadixRouter({ cacheSize: 0 })).not.toThrow();
  });

  it('rejects a wildcard that is not the last segment', () => {
    const router = new RadixRouter<string>();
    expect(() => router.insert('GET', '/*rest/x', 'x')).toThrow(/must be the last segment/);
  });

  it('rejects an empty route path', () => {
    const router = new RadixRouter<string>();
    expect(() => router.insert('GET', '', 'x')).toThrow(/must start with "\/"/);
  });

  it('leaves nothing in the tree when the pattern itself is refused', () => {
    for (const refused of ['/:a/:a', '/:a/:b-c', '/:a/*b-c', '/:a/*b/c']) {
      const router = new RadixRouter<string>();
      expect(() => router.insert('GET', refused, 'x'), refused).toThrow();
      expect(() => router.insert('GET', '/:other', 'ok'), refused).not.toThrow();
      expect(router.match('GET', '/1')?.params).toEqual({ other: '1' });
    }
  });

  it('reports a repeated wildcard route as a duplicate, not as a conflict', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/files/*a', 'a');
    expect(() => router.insert('GET', '/files/*a', 'again')).toThrow(/Duplicate route GET "\/files\/\*a"/);
  });

  it('names the conflicting wildcard when two routes give the same node different wildcard names', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/files/*a', 'a');
    expect(() => router.insert('GET', '/files/*b', 'b')).toThrow(/Conflicting wildcard "b"/);
    expect(router.size).toBe(1);
  });
});

describe('RadixRouter — reserved capture names', () => {
  const reserved = ['__proto__', 'constructor', 'prototype'];

  it('refuses them as parameter and as wildcard, and leaves nothing in the tree', () => {
    for (const name of reserved) {
      for (const [path, message] of [
        ['/:' + name, /Invalid parameter name .* reserved or malformed/],
        ['/a/:' + name + '/b', /Invalid parameter name .* reserved or malformed/],
        ['/a/*' + name, /Invalid wildcard name .* reserved or malformed/],
      ] as const) {
        const router = new RadixRouter<string>();
        expect(() => router.insert('GET', path, 'x'), path).toThrow(message);
        expect(() => router.insert('GET', path, 'x'), path).toThrow('"' + name + '"');
        expect(router.size).toBe(0);
        router.insert('GET', '/:id', 'ok');
        expect(router.match('GET', '/1')?.params).toEqual({ id: '1' });
      }
    }
  });

  it('keeps every name whose value reaches the params, on a fresh and on a cached match', () => {
    const names = [
      'id', 'user_id', 'name', '_', '_id', 'ID2', '0', 'proto', '__proto', 'proto__', '___proto__', '__proto___', 'constructors', 'my_constructor',
      'Constructor', 'prototypes', 'toString', 'valueOf', 'hasOwnProperty', 'isPrototypeOf', '__defineGetter__', '__lookupSetter__',
    ];
    for (const name of names) {
      const router = new RadixRouter<string>().insert('GET', '/p/:' + name, 'param').insert('GET', '/w/*' + name, 'wildcard');
      for (const [path, value] of [['/p/abc', 'abc'], ['/w/a/b', 'a/b']] as const) {
        for (let round = 0; round < 2; round += 1) {
          const params = router.match('GET', path)?.params ?? {};
          expect(Object.entries(params), path + ' ' + name).toEqual([[name, value]]);
          expect(Object.getPrototypeOf(params)).toBe(Object.prototype);
        }
      }
    }
  });

  it('leaves static segments and request paths with those words alone', () => {
    const router = new RadixRouter<string>().insert('GET', '/__proto__/constructor', 'static').insert('GET', '/users/:id', 'user');
    expect(router.match('GET', '/__proto__/constructor')?.value).toBe('static');
    expect(router.match('GET', '/users/__proto__')?.params).toEqual({ id: '__proto__' });
  });
});

describe('RadixRouter — remove', () => {
  it('removes only the named route and leaves the others matching', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/a/b', 'ab');
    router.insert('GET', '/a/:id', 'param');
    router.remove('GET', '/a/b');
    expect(router.size).toBe(1);
    expect(router.match('GET', '/a/b')?.value).toBe('param');
  });

  it('ignores routes that were never inserted, however deep or under whichever method', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/a/b', 'ab');
    expect(() => router.remove('GET', '/x/y/z')).not.toThrow();
    expect(() => router.remove('PUT', '/a/b')).not.toThrow();
    expect(() => router.remove('GET', '/a/b/c')).not.toThrow();
    expect(router.size).toBe(1);
    expect(router.match('GET', '/a/b')?.value).toBe('ab');
  });
});

describe('RadixRouter — cache limits', () => {
  it('caches a path of exactly 256 characters and never a longer one', () => {
    const router = new RadixRouter<string>({ cacheSize: 8 });
    router.insert('GET', '/:id', 'id');
    const atLimit = `/${'a'.repeat(255)}`;
    const overLimit = `/${'a'.repeat(256)}`;

    router.match('GET', atLimit);
    router.match('GET', atLimit);
    expect(router.cacheStats).toEqual({ hits: 1, misses: 1, evictions: 0 });

    router.match('GET', overLimit);
    router.match('GET', overLimit);
    expect(router.cacheStats).toEqual({ hits: 1, misses: 1, evictions: 0 });
  });

  it('gives a recently hit entry a second chance before it is evicted', () => {
    const router = new RadixRouter<string>({ cacheSize: 2 });
    router.insert('GET', '/:id', 'id');

    router.match('GET', '/a'); // miss, cache: [a]
    router.match('GET', '/b'); // miss, cache: [a, b]
    router.match('GET', '/a'); // hit, a is referenced
    router.match('GET', '/c'); // evicts b: a gets its second chance and is requeued, cache: [a, c]
    expect(router.cacheStats).toEqual({ hits: 1, misses: 3, evictions: 1 });

    router.match('GET', '/d'); // a was not hit since its second chance, so it is evicted now
    expect(router.cacheStats.evictions).toBe(2);

    router.match('GET', '/a'); // a miss: it was evicted, not kept
    expect(router.cacheStats).toEqual({ hits: 1, misses: 5, evictions: 3 });
  });
});

describe('RadixRouter — what a lookup exposes', () => {
  it('does not expose a parameter captured by a branch that backtracked', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/:a/:b/x', 'deep');
    router.insert('GET', '/*rest', 'wild');

    const state = router.createState();
    expect(router.matchInto('GET', '/b/c/d', state)).toBe(true);
    expect(state.count).toBe(1);
    expect(state.param('a')).toBeUndefined();
    expect(state.param('b')).toBeUndefined();
    expect(state.rawParam('b')).toBeUndefined();
    expect(state.param('rest')).toBe('b/c/d');

    // Uncached router: a cache hit would copy the captures and hide stale names past `count`.
    const uncached = new RadixRouter<string>({ cacheSize: 0 });
    uncached.insert('GET', '/:a/:b/x', 'deep');
    uncached.insert('GET', '/*rest', 'wild');
    expect(uncached.match('GET', '/b/c/d')?.params).toEqual({ rest: 'b/c/d' });
  });

  it('returns undefined for a parameter the matched route does not have', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/p/:id', 'param');
    const state = router.createState();
    expect(router.matchInto('GET', '/p/7', state)).toBe(true);
    expect(state.param('missing')).toBeUndefined();
    expect(state.rawParam('missing')).toBeUndefined();
    expect(state.param('id')).toBe('7');
  });

  it('flags a wildcard capture on the match state and clears the flag for a parameter match', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/p/:id', 'param');
    router.insert('GET', '/w/*rest', 'wild');
    const state = router.createState();

    expect(router.matchInto('GET', '/w/1/2', state)).toBe(true);
    expect(state.wildcard).toBe(true);
    expect(router.matchInto('GET', '/w', state)).toBe(true);
    expect(state.wildcard).toBe(true);
    expect(router.matchInto('GET', '/p/1', state)).toBe(true);
    expect(state.wildcard).toBe(false);
  });

  it('keeps a cached capture intact when the caller reuses its match state for other paths', () => {
    const router = new RadixRouter<string>({ cacheSize: 8 });
    router.insert('GET', '/u/:id/:tag', 'user');
    const state = router.createState();

    expect(router.matchInto('GET', '/u/1/alpha', state)).toBe(true);
    expect(router.matchInto('GET', '/u/22/beta-longer', state)).toBe(true);
    expect(router.matchInto('GET', '/u/1/alpha', state)).toBe(true);
    expect(state.param('id')).toBe('1');
    expect(state.param('tag')).toBe('alpha');
    expect(router.cacheStats.hits).toBe(1);
  });
});
