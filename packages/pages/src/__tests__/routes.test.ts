import { describe, expect, it } from 'vitest';
import { fileToPattern, pageRoutes } from '../routes.js';

describe('fileToPattern', () => {
  it.each([
    ['index.tsx', '/'],
    ['admin/index.ts', '/admin'],
    ['users/[id].tsx', '/users/:id'],
    ['docs/[...path].tsx', '/docs/*path'],
    ['(marketing)/about.tsx', '/about'],
    ['(marketing)/index.tsx', '/'],
    ['_components/card.tsx', undefined],
    ['nested/_parts/thing.tsx', undefined],
    ['logo.svg', undefined],
  ] as const)('maps %s to %s', (file, pattern) => {
    expect(fileToPattern(file)).toBe(pattern);
  });

  it('rejects a wildcard before the final segment', () => {
    expect(() => fileToPattern('files/[...path]/index.tsx')).toThrow(/wildcard.*before the last segment/);
  });

  it('rejects invalid parameter names', () => {
    expect(() => fileToPattern('users/[bad-name].tsx')).toThrow(/parameter name/);
  });

  it('rejects mixed static and parameter text in a segment', () => {
    expect(() => fileToPattern('users/pre-[id].tsx')).toThrow(/mixes text and a \[param\]/);
  });
});

describe('pageRoutes', () => {
  it('orders static routes before params and wildcards', () => {
    const routes = pageRoutes(
      [
        '/app/pages/docs/[...path].tsx',
        '/app/pages/users/[id].tsx',
        '/app/pages/users/new.tsx',
        '/app/pages/index.tsx',
        '/app/pages/about.tsx',
      ],
      '/pages/',
    );

    expect(routes.map(({ pattern }) => pattern)).toEqual(['/', '/about', '/users/new', '/users/:id', '/docs/*path']);
  });

  it('rejects duplicate dynamic patterns with different parameter names', () => {
    expect(() =>
      pageRoutes(['/app/pages/users/[id].tsx', '/app/pages/users/[slug].tsx'], '/pages/'),
    ).toThrow(/users\/\[slug\].*users\/\[id\].*both serve \/users\/:slug/);
  });
});
