import { afterEach, describe, expect, it, vi } from 'vitest';

describe('entry point registration guard', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it('does not register elements when customElements exists without HTMLElement', async () => {
    expect(typeof globalThis.HTMLElement).toBe('undefined');
    const define = vi.fn();
    const get = vi.fn(() => undefined);
    vi.stubGlobal('customElements', { get, define });
    vi.resetModules();
    await expect(import('../src/charts.js')).resolves.toBeDefined();
    expect(define).not.toHaveBeenCalled();
  });

  it('registers elements when both customElements and HTMLElement exist', async () => {
    const define = vi.fn();
    const get = vi.fn(() => undefined);
    vi.stubGlobal('customElements', { get, define });
    vi.stubGlobal('HTMLElement', class {});
    vi.resetModules();
    await expect(import('../src/charts.js')).resolves.toBeDefined();
    expect(define).toHaveBeenCalledWith('tk-chart', expect.anything());
    expect(define).toHaveBeenCalledWith('tk-sparkline', expect.anything());
  });
});
