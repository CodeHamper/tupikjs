import { describe, expect, it } from 'vitest';
import { definePage, isPage } from '../page.js';

const component = () => null;

describe('definePage', () => {
  it('marks and freezes a valid page', () => {
    const page = definePage({ access: 'public', component });

    expect(isPage(page)).toBe(true);
    expect(Object.isFrozen(page)).toBe(true);
    expect(page.component).toBe(component);
  });

  it('requires an access rule', () => {
    expect(() => definePage({ component } as never)).toThrow('`access` is required');
  });

  it('requires a props schema when the page has a loader', () => {
    expect(() => definePage({ access: 'public', load: () => ({}), component } as never)).toThrow(
      'must declare `props`',
    );
  });

  it('requires the page component to be a function', () => {
    expect(() => definePage({ access: 'public', component: 'not a component' } as never)).toThrow(
      '`component` must be a Preact component',
    );
  });
});

describe('isPage', () => {
  it('returns false for values not returned by definePage', () => {
    expect(isPage(null)).toBe(false);
    expect(isPage({ access: 'public', component })).toBe(false);
    expect(isPage('page')).toBe(false);
  });
});
