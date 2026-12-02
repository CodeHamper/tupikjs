import { beforeEach, describe, expect, it } from 'vitest';
import { RadixRouter } from '../radix.js';

describe('RadixRouter — static routes', () => {
  let router: RadixRouter<string>;

  beforeEach(() => {
    router = new RadixRouter<string>();
    router.insert('GET', '/', 'root');
    router.insert('GET', '/users', 'users');
    router.insert('GET', '/users/me', 'me');
    router.insert('POST', '/users', 'create-user');
  });

  it('matches the root path', () => {
    expect(router.match('GET', '/')?.value).toBe('root');
  });

  it('matches nested static paths', () => {
    expect(router.match('GET', '/users')?.value).toBe('users');
    expect(router.match('GET', '/users/me')?.value).toBe('me');
  });

  it('returns null for unknown paths', () => {
    expect(router.match('GET', '/missing')).toBeNull();
    expect(router.match('GET', '/users/me/profile')).toBeNull();
  });

  it('keeps methods isolated', () => {
    expect(router.match('POST', '/users')?.value).toBe('create-user');
    expect(router.match('DELETE', '/users')).toBeNull();
  });

  it('distinguishes trailing slashes', () => {
    router.insert('GET', '/trail', 'no-slash');
    router.insert('GET', '/trail/', 'slash');
    expect(router.match('GET', '/trail')?.value).toBe('no-slash');
    expect(router.match('GET', '/trail/')?.value).toBe('slash');
  });

  it('splits shared static prefixes', () => {
    router.insert('GET', '/search', 'search');
    router.insert('GET', '/searching', 'searching');
    router.insert('GET', '/search/:term', 'search-term');
    expect(router.match('GET', '/search')?.value).toBe('search');
    expect(router.match('GET', '/searching')?.value).toBe('searching');
    expect(router.match('GET', '/search/books')?.params['term']).toBe('books');
  });

  it('counts registered routes', () => {
    expect(router.size).toBe(4);
  });
});

describe('RadixRouter — parameters', () => {
  let router: RadixRouter<string>;

  beforeEach(() => {
    router = new RadixRouter<string>();
    router.insert('GET', '/users/:id', 'user');
    router.insert('GET', '/users/me', 'me');
    router.insert('GET', '/orgs/:orgId/repos/:repoId', 'repo');
  });

  it('captures a single parameter', () => {
    const match = router.match('GET', '/users/42');
    expect(match?.value).toBe('user');
    expect(match?.params['id']).toBe('42');
  });

  it('captures multiple parameters', () => {
    const match = router.match('GET', '/orgs/acme/repos/tupik');
    expect(match?.value).toBe('repo');
    expect(match?.params['orgId']).toBe('acme');
    expect(match?.params['repoId']).toBe('tupik');
  });

  it('does not match empty parameter segments', () => {
    expect(router.match('GET', '/users/')).toBeNull();
  });

  it('prefers static segments over parameters', () => {
    expect(router.match('GET', '/users/me')?.value).toBe('me');
  });

  it('backtracks from a static branch to a parameter branch', () => {
    router.insert('GET', '/a/b/c', 'static');
    router.insert('GET', '/a/:p/c', 'param');
    expect(router.match('GET', '/a/b/c')?.value).toBe('static');
    expect(router.match('GET', '/a/x/c')?.value).toBe('param');
    expect(router.match('GET', '/a/b/d')).toBeNull();
  });
});

describe('RadixRouter — wildcards', () => {
  let router: RadixRouter<string>;

  beforeEach(() => {
    router = new RadixRouter<string>();
    router.insert('GET', '/files/*', 'files');
    router.insert('GET', '/files/readme', 'readme');
    router.insert('GET', '/assets/*path', 'asset');
    router.insert('GET', '/files/:name', 'named');
  });

  it('captures the rest of the path', () => {
    const match = router.match('GET', '/files/css/app.css');
    expect(match?.value).toBe('files');
    expect(match?.params['*']).toBe('css/app.css');
  });

  it('captures an empty tail after the slash', () => {
    expect(router.match('GET', '/files/')?.params['*']).toBe('');
  });

  it('matches the bare prefix with an empty capture', () => {
    expect(router.match('GET', '/files')?.params).toEqual({ '*': '' });
    expect(router.match('GET', '/file')).toBeNull();
  });

  it('supports named wildcards', () => {
    expect(router.match('GET', '/assets/js/main.js')?.params['path']).toBe('js/main.js');
  });

  it('prefers static segments over wildcards', () => {
    expect(router.match('GET', '/files/readme')?.value).toBe('readme');
  });

  it('backtracks from a parameter branch to a wildcard', () => {
    expect(router.match('GET', '/files/a')?.value).toBe('named');
    expect(router.match('GET', '/files/a/b')?.value).toBe('files');
  });
});

describe('RadixRouter — methods', () => {
  it('falls back from HEAD to GET', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/health', 'ok');
    expect(router.match('HEAD', '/health')?.value).toBe('ok');
  });

  it('does not fall back from HEAD when HEAD is registered', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/health', 'ok');
    router.insert('HEAD', '/health', 'head');
    expect(router.match('HEAD', '/health')?.value).toBe('head');
  });
});

describe('RadixRouter — validation', () => {
  it('rejects paths without a leading slash', () => {
    const router = new RadixRouter<string>();
    expect(() => router.insert('GET', 'users', 'x')).toThrow(/must start with/);
  });

  it('rejects query strings and fragments', () => {
    const router = new RadixRouter<string>();
    expect(() => router.insert('GET', '/users?page=1', 'x')).toThrow(/query string/);
    expect(() => router.insert('GET', '/users#top', 'x')).toThrow(/query string/);
  });

  it('rejects wildcards that are not the last segment', () => {
    const router = new RadixRouter<string>();
    expect(() => router.insert('GET', '/a/*/b', 'x')).toThrow(/last segment/);
    expect(() => router.insert('GET', '/a/*rest/b', 'x')).toThrow(/last segment/);
  });

  it('rejects duplicate parameter names', () => {
    const router = new RadixRouter<string>();
    expect(() => router.insert('GET', '/:id/:id', 'x')).toThrow(/Duplicate parameter/);
  });

  it('rejects invalid parameter and wildcard names', () => {
    const router = new RadixRouter<string>();
    expect(() => router.insert('GET', '/:', 'x')).toThrow(/Invalid parameter/);
    expect(() => router.insert('GET', '/:bad-name', 'x')).toThrow(/Invalid parameter/);
    expect(() => router.insert('GET', '/a/**', 'x')).toThrow(/Invalid wildcard/);
  });

  it('rejects duplicate routes', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/users', 'first');
    expect(() => router.insert('GET', '/users', 'second')).toThrow(/Duplicate route/);
  });

  it('rejects conflicting parameter names at the same position', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/users/:id', 'first');
    expect(() => router.insert('GET', '/users/:name', 'second')).toThrow(/Conflicting parameter/);
  });
});

describe('RadixRouter — match state', () => {
  it('reuses the same buffers across lookups', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/users/:id/posts/:postId', 'post');
    const state = router.createState();
    const { starts, ends, names } = state;

    for (let i = 0; i < 50; i += 1) {
      expect(router.matchInto('GET', `/users/${i}/posts/${i * 2}`, state)).toBe(true);
      expect(state.param('id')).toBe(String(i));
      expect(state.param('postId')).toBe(String(i * 2));
    }

    expect(state.starts).toBe(starts);
    expect(state.ends).toBe(ends);
    expect(state.names).toBe(names);
  });

  it('exposes params as a plain record', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/users/:id', 'user');
    const state = router.createState();
    expect(router.matchInto('GET', '/users/7', state)).toBe(true);
    expect(state.params()['id']).toBe('7');
    expect(state.count).toBe(1);
  });

  it('resets state after a failed match', () => {
    const router = new RadixRouter<string>();
    router.insert('GET', '/users/:id', 'user');
    const state = router.createState();
    expect(router.matchInto('GET', '/users/7', state)).toBe(true);
    expect(router.matchInto('GET', '/missing', state)).toBe(false);
    expect(state.value).toBeUndefined();
    expect(state.count).toBe(0);
  });
});

describe('RadixRouter — LFU cache', () => {
  it('counts hits and misses for repeated lookups', () => {
    const router = new RadixRouter<string>({ cacheSize: 8 });
    router.insert('GET', '/items/:id', 'item');
    const state = router.createState();

    expect(router.matchInto('GET', '/items/1', state)).toBe(true);
    expect(router.matchInto('GET', '/items/1', state)).toBe(true);

    expect(router.cacheStats.misses).toBe(1);
    expect(router.cacheStats.hits).toBe(1);
  });

  it('evicts the least frequently used entry when full', () => {
    const router = new RadixRouter<string>({ cacheSize: 2 });
    router.insert('GET', '/items/:id', 'item');
    const state = router.createState();

    router.matchInto('GET', '/items/1', state);
    router.matchInto('GET', '/items/2', state);
    router.matchInto('GET', '/items/1', state);
    router.matchInto('GET', '/items/3', state);

    expect(router.cacheStats.evictions).toBe(1);
    expect(router.matchInto('GET', '/items/2', state)).toBe(true);
    expect(state.param('id')).toBe('2');
  });

  it('can be disabled', () => {
    const router = new RadixRouter<string>({ cacheSize: 0 });
    router.insert('GET', '/items/:id', 'item');
    const state = router.createState();

    expect(router.matchInto('GET', '/items/1', state)).toBe(true);
    expect(router.matchInto('GET', '/items/1', state)).toBe(true);
    expect(router.cacheStats).toEqual({ hits: 0, misses: 0, evictions: 0 });
  });
});
