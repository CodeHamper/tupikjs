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

describe('hydrateIslands with deferred strategies', () => {
  function deferred(strategy: string, media?: string): HTMLElement {
    return { dataset: { island: 'Late', props: '{}', hydrate: strategy, ...(media === undefined ? {} : { media }) }, firstElementChild: null } as unknown as HTMLElement;
  }
  const modules = { './islands/Late.tsx': { default: island('Late', () => null) } };
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('hydrates idle islands when the browser is idle, falling back to a timer', async () => {
    const hydrate = vi.mocked(preact.hydrate);
    hydrate.mockClear();
    vi.useFakeTimers();
    const element = deferred('idle');
    await expect(hydrateIslands(modules, fakeRoot([element]))).resolves.toBe(0);
    expect(hydrate).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(250);
    expect(hydrate).toHaveBeenCalledOnce();
    vi.useRealTimers();
    const idle = vi.fn((run: () => void) => run());
    vi.stubGlobal('requestIdleCallback', idle);
    await hydrateIslands(modules, fakeRoot([deferred('idle')]));
    expect(idle).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });

  it('hydrates visible islands once they intersect', async () => {
    const hydrate = vi.mocked(preact.hydrate);
    hydrate.mockClear();
    let notify: (entries: { isIntersecting: boolean }[]) => void = () => undefined;
    const disconnect = vi.fn();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: typeof notify) {
          notify = callback;
        }
        observe() {}
        disconnect = disconnect;
      },
    );
    await hydrateIslands(modules, fakeRoot([deferred('visible')]));
    notify([{ isIntersecting: false }]);
    await flush();
    expect(hydrate).not.toHaveBeenCalled();
    notify([{ isIntersecting: true }]);
    await flush();
    expect(hydrate).toHaveBeenCalledOnce();
    expect(disconnect).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('hydrates media islands when the query matches, now or later', async () => {
    const hydrate = vi.mocked(preact.hydrate);
    hydrate.mockClear();
    let change: (event: { matches: boolean }) => void = () => undefined;
    const query = { matches: false, addEventListener: (_: string, listener: typeof change) => (change = listener), removeEventListener: vi.fn() };
    vi.stubGlobal('matchMedia', () => query);
    await hydrateIslands(modules, fakeRoot([deferred('media', '(max-width: 40rem)')]));
    change({ matches: false });
    await flush();
    expect(hydrate).not.toHaveBeenCalled();
    change({ matches: true });
    await flush();
    expect(hydrate).toHaveBeenCalledOnce();
    expect(query.removeEventListener).toHaveBeenCalled();
    query.matches = true;
    await hydrateIslands(modules, fakeRoot([deferred('media', 'all')]));
    await flush();
    expect(hydrate).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });

  it('hydrates at once when the browser lacks the API', async () => {
    const hydrate = vi.mocked(preact.hydrate);
    hydrate.mockClear();
    await hydrateIslands(modules, fakeRoot([deferred('visible'), deferred('media', 'all')]));
    await flush();
    expect(hydrate).toHaveBeenCalledTimes(2);
  });
});

describe('hydrateIslands races and failures', () => {
  it('hydrates an element once when two calls overlap', async () => {
    const hydrate = vi.mocked(preact.hydrate);
    hydrate.mockClear();
    const element = fakeElement('Slow', '{}');
    const modules = { './islands/Slow.tsx': async () => ({ default: island('Slow', () => null) }) };

    const counts = await Promise.all([hydrateIslands(modules, fakeRoot([element])), hydrateIslands(modules, fakeRoot([element]))]);
    expect(counts.reduce((sum, value) => sum + value, 0)).toBe(1);
    expect(hydrate).toHaveBeenCalledOnce();
  });

  it('warns and goes on when a lazy module fails to load', async () => {
    const hydrate = vi.mocked(preact.hydrate);
    hydrate.mockClear();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const broken = fakeElement('Broken', '{}');
    const good = fakeElement('Good', '{}');
    const modules = {
      './islands/Broken.tsx': () => Promise.reject(new Error('chunk failed')),
      './islands/Good.tsx': { default: island('Good', () => null) },
    };

    await expect(hydrateIslands(modules, fakeRoot([broken, good]))).resolves.toBe(1);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('island "Broken" could not load'));
    expect(broken.dataset.hydrated).toBeUndefined();
    warn.mockRestore();
  });
});
