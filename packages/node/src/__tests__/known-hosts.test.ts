import { describe, expect, it } from 'vitest';
import { cachedHosts, requestUrl } from '../fast-path.js';

// These tests share the module-level host cache; each fills it past its 64 entries, so they pass in either order.
describe('requestUrl host cache', () => {
  it('stays bounded and evicts only the oldest hosts when many distinct hosts arrive', () => {
    expect(requestUrl('api.example.com', '/a')).toBe('http://api.example.com/a');
    const spoofed = Array.from({ length: 100 }, (_, index) => `h${index}.example`);
    for (const host of spoofed) expect(requestUrl(host, '/x?y=1')).toBe(`http://${host}/x?y=1`);
    const cached = cachedHosts();
    expect(cached).toHaveLength(64);
    // The newest 64 are kept: a full clear would have left only the hosts seen after it.
    expect(cached).toEqual(spoofed.slice(-64));
    // Previously seen and new hosts still produce the same URL, cached or not.
    expect(requestUrl('api.example.com', '/a')).toBe('http://api.example.com/a');
    expect(requestUrl('h0.example', '/b')).toBe('http://h0.example/b');
    expect(requestUrl('h99.example', '/c')).toBe('http://h99.example/c');
    expect(requestUrl('new.example:8080', '/d')).toBe('http://new.example:8080/d');
    expect(cachedHosts()).toHaveLength(64);
    expect(cachedHosts().at(-1)).toBe('new.example:8080');
  });

  it('keeps the newest host after one burst past the limit', () => {
    for (let index = 0; index < 65; index++) requestUrl(`burst${index}.example`, '/');
    requestUrl('server.example', '/');
    for (let index = 65; index < 128; index++) requestUrl(`burst${index}.example`, '/');
    // 63 newer hosts arrived after the server's name: it is still cached.
    expect(cachedHosts()).toContain('server.example');
  });
});
