import { describe, expect, it } from 'vitest';
import { jsonLdGraph } from '../index.js';

const site = { '@id': 'https://x.dev/#site', '@type': 'WebSite', publisher: { '@id': 'https://x.dev/#org' } };
const org = { '@id': 'https://x.dev/#org', '@type': 'Organization', name: 'X' };

describe('jsonLdGraph', () => {
  it('wraps the nodes in one schema.org graph, in order', () => {
    expect(jsonLdGraph([site, org])).toEqual({ '@context': 'https://schema.org', '@graph': [site, org] });
  });

  it('refuses two nodes with one @id', () => {
    expect(() => jsonLdGraph([site, org, { ...org, name: 'Y' }])).toThrow('pages: jsonLdGraph has two nodes with the @id "https://x.dev/#org"');
  });

  it('refuses a node that is not an object, and says which', () => {
    expect(() => jsonLdGraph([site, null as never])).toThrow('pages: node 2 of jsonLdGraph is not an object');
    expect(() => jsonLdGraph(['x' as never])).toThrow('pages: node 1 of jsonLdGraph is not an object');
  });

  it('refuses a node without an @id', () => {
    expect(() => jsonLdGraph([{ '@type': 'Thing' } as never])).toThrow('needs an `@id`');
    expect(() => jsonLdGraph([{ '@type': 'Thing', '@id': '' }])).toThrow('needs an `@id`');
  });
});
