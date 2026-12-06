import { h } from 'preact';
import { renderToString } from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { collectIslands, island, serializeProps } from '../island.js';

const Counter = ({ count }: { count: number }) => h('span', null, count);

describe('island', () => {
  it('validates names and exposes the marked component', () => {
    const CounterIsland = island('Counter_v2-compact', Counter);

    expect(CounterIsland.islandName).toBe('Counter_v2-compact');
    expect(CounterIsland.component).toBe(Counter);
    expect(() => island('2Counter', Counter)).toThrow(/not a valid island name/);
    expect(() => island('Counter space', Counter)).toThrow(/not a valid island name/);
  });

  it('serializes plain JSON props and rejects values that cannot be rebuilt', () => {
    expect(serializeProps('Counter', { count: 3, options: { compact: true } })).toBe(
      '{"count":3,"options":{"compact":true}}',
    );
    expect(() => serializeProps('Counter', { onClick: () => undefined })).toThrow(/prop "onClick" is a function/);
    expect(() => serializeProps('Counter', { value: Symbol('value') })).toThrow(/prop "value" is a symbol/);
    expect(() => serializeProps('Counter', { value: 1n })).toThrow(/prop "value" is a bigint/);
    expect(() => serializeProps('Counter', { children: 'text' })).toThrow(/children cannot be sent/);
  });

  it('collects an island while rendering its server wrapper', () => {
    const CounterIsland = island('Counter', Counter);
    const collected = collectIslands(() => renderToString(h(CounterIsland, { count: 3 })));

    expect(collected.islands).toEqual(new Set(['Counter']));
    expect(collected.result).toContain('<tupik-island');
    expect(collected.result).toContain('data-island="Counter"');
  });

  it('restores the outer collector after a nested collection', () => {
    const Outer = island('Outer', Counter);
    const Inner = island('Inner', Counter);
    const outer = collectIslands(() => {
      const inner = collectIslands(() => renderToString(h(Inner, { count: 1 })));
      expect(inner.islands).toEqual(new Set(['Inner']));
      return renderToString(h(Outer, { count: 2 }));
    });

    expect(outer.islands).toEqual(new Set(['Outer']));
  });
});
