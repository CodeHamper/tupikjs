import * as preact from 'preact';
import { describe, expect, it, vi } from 'vitest';
import { hydrateIslands, islandNameOf } from '../client.js';
import { island } from '../island.js';

vi.mock('preact', async (importOriginal) => {
  const actual = await importOriginal<typeof import('preact')>();
  return { ...actual, hydrate: vi.fn() };
});

function fakeElement(name: string, props: string): HTMLElement {
  // Hydration only reads and writes dataset on these test elements.
  return { dataset: { island: name, props } } as unknown as HTMLElement;
}

function fakeRoot(elements: readonly HTMLElement[]): ParentNode {
  // This root only needs the querySelectorAll surface used by hydrateIslands.
  return {
    querySelectorAll: () => {
      const matches = [...elements];
      return Object.assign(matches, { item: (index: number) => matches[index] ?? null }) as unknown as NodeListOf<HTMLElement>;
    },
  } as unknown as ParentNode;
}

describe('hydrateIslands', () => {
  it('maps module paths to island names', () => {
    expect(islandNameOf('./islands/Counter.tsx')).toBe('Counter');
    expect(islandNameOf('Counter.mjs')).toBe('Counter');
  });

  it('loads used lazy modules, hydrates eager modules and leaves unknown islands static', async () => {
    const hydrate = vi.mocked(preact.hydrate);
    hydrate.mockClear();
    const LazyComponent = () => null;
    const EagerComponent = () => null;
    const LazyIsland = island('Lazy', LazyComponent);
    const EagerIsland = island('Eager', EagerComponent);
    const lazyUsed = vi.fn(async () => ({ default: LazyIsland }));
    const lazyUnused = vi.fn(async () => ({ default: island('Unused', () => null) }));
    const lazyElement = fakeElement('Lazy', '{"count":2}');
    const eagerElement = fakeElement('Eager', '{"label":"ok"}');
    const unknownElement = fakeElement('Missing', '{}');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const count = await hydrateIslands(
      {
        './islands/Lazy.tsx': lazyUsed,
        './islands/Unused.tsx': lazyUnused,
        './islands/Eager.tsx': { default: EagerIsland },
      },
      fakeRoot([lazyElement, eagerElement, unknownElement]),
    );

    expect(count).toBe(2);
    expect(lazyUsed).toHaveBeenCalledOnce();
    expect(lazyUnused).not.toHaveBeenCalled();
    expect(hydrate).toHaveBeenCalledTimes(2);
    expect(hydrate).toHaveBeenCalledWith(
      expect.objectContaining({ type: LazyComponent, props: { count: 2 } }),
      lazyElement,
    );
    expect(hydrate).toHaveBeenCalledWith(
      expect.objectContaining({ type: EagerComponent, props: { label: 'ok' } }),
      eagerElement,
    );
    expect(lazyElement.dataset.hydrated).toBe('');
    expect(eagerElement.dataset.hydrated).toBe('');
    expect(unknownElement.dataset.hydrated).toBeUndefined();
    expect(warn).toHaveBeenCalledWith('[tupik] island "Missing" has no module in islands/; it stays static');
  });
});

describe('hydrateIslands with unreadable props', () => {
  it('skips an island whose data-props is not JSON and still hydrates the others', async () => {
    const hydrate = vi.mocked(preact.hydrate);
    hydrate.mockClear();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const good = fakeElement('Good', '{}');
    const broken = fakeElement('Broken', '{not json');
    const modules = { './islands/Good.tsx': { default: island('Good', () => null) }, './islands/Broken.tsx': { default: island('Broken', () => null) } };

    await expect(hydrateIslands(modules, fakeRoot([broken, good]))).resolves.toBe(1);
    expect(hydrate).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"Broken" has unreadable data-props'));
    expect(broken.dataset.hydrated).toBeUndefined();
    warn.mockRestore();
  });
});
