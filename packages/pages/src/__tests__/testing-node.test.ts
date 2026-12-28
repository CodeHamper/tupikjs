import { describe, expect, it } from 'vitest';
import { mountRoute, routeUrl, setTestRoute } from '../testing.js';

/** The default environment of the package: Node, without a DOM. */
describe('@tupik/pages/testing without a DOM', () => {
  it('imports and builds addresses', () => {
    expect(typeof document).toBe('undefined');
    expect(routeUrl({ route: '/posts/:slug', params: { slug: 'a b' }, query: { page: 2 } })).toBe('/posts/a%20b?page=2');
  });

  it('says what is missing when it needs one', () => {
    expect(() => setTestRoute({ route: '/' })).toThrow('pages: setTestRoute needs a DOM; run the test in jsdom');
    expect(() => mountRoute(() => null, { route: '/' })).toThrow('pages: mountRoute needs a DOM; run the test in jsdom');
  });
});
