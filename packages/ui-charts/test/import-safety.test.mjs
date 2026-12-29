import { describe, expect, it } from 'vitest';

describe('import safety without a DOM', () => {
  it('imports the entry point in Node with no document, window or customElements', async () => {
    expect(typeof globalThis.document).toBe('undefined');
    expect(typeof globalThis.window).toBe('undefined');
    expect(typeof globalThis.customElements).toBe('undefined');
    expect(typeof globalThis.HTMLElement).toBe('undefined');
    await expect(import('../src/charts.js')).resolves.toBeDefined();
  });
});
