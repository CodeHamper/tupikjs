import { describe, expect, it } from 'vitest';
import { createContext } from '../context.js';
import { ModuleBuilder } from '../module.js';

describe('coverage gaps', () => {
  it('preserves three duplicate query values in insertion order', () => {
    const ctx = createContext<Record<string, unknown>>({
      req: new Request('http://localhost/?tag=a&tag=b&tag=c'),
      deps: {},
    });

    expect(ctx.query).toEqual({ tag: ['a', 'b', 'c'] });
  });

  it('exposes the module prefix and returns a copy of its routes', () => {
    const builder = new ModuleBuilder('/api').access('public');
    const first = builder.routes;
    const second = builder.routes;

    expect(builder.prefix).toBe('/api');
    expect(first).toEqual([]);
    expect(second).toEqual([]);
    expect(first).not.toBe(second);
  });
});
