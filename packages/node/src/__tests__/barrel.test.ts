import { describe, expect, it } from 'vitest';
import * as node from '../index.js';

describe('@tupik/node — public entry point', () => {
  it('re-exports the driver API', () => {
    expect(typeof node.serve).toBe('function');
    expect(typeof node.dispatch).toBe('function');
    expect(typeof node.toWebRequest).toBe('function');
    expect(typeof node.sendResponse).toBe('function');
    expect(typeof node.upgradeWebSocket).toBe('function');
    expect(typeof node.dispatchUpgrade).toBe('function');
    expect(new node.PayloadTooLargeError(1).status).toBe(413);
  });
});
