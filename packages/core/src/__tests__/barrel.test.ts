import { describe, expect, it } from 'vitest';
import * as core from '../index.js';
import * as router from '../router/index.js';

describe('@tupik/core — public entry points', () => {
  it('re-exports the runtime API from the package barrel', () => {
    expect(typeof core.createApp).toBe('function');
    expect(typeof core.createModule).toBe('function');
    expect(typeof core.HttpError).toBe('function');
    expect(typeof core.readLimitedBytes).toBe('function');
    expect(core.RadixRouter).toBe(router.RadixRouter);
  });

  it('exposes the router barrel with a working decodeParam', () => {
    expect(router.decodeParam('a%20b')).toBe('a b');
    const r = new router.RadixRouter<string>();
    r.insert('GET', '/x/:id', 'v');
    expect(r.match('GET', '/x/1')?.params).toEqual({ id: '1' });
  });
});
