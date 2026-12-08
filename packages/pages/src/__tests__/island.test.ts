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

  it('refuses an island rendered inside another island', () => {
    const Inner = island('Inner', Counter);
    const Outer = island('Outer', () => h('div', null, h(Inner, { count: 1 })));

    expect(() => collectIslands(() => renderToString(h(Outer, {})))).toThrow(/"Inner" is rendered inside island "Outer"/);
    const Sibling = island('Sibling', Counter);
    expect(() => collectIslands(() => renderToString(h('div', null, h(Sibling, { count: 1 }), h(Sibling, { count: 2 }))))).not.toThrow();
  });

  it('escapes hostile string props in data-props and round-trips them', () => {
    const Echo = island('Echo', ({ text }: { text: string }) => h('span', null, text));
    const text = `"><script>alert('x')</script>&amp;'`;
    const html = collectIslands(() => renderToString(h(Echo, { text }))).result;

    expect(html).not.toContain('<script>');
    expect(html).not.toMatch(/data-props="[^"]*"[^ >]/);
    const encoded = /data-props="([^"]*)"/.exec(html)?.[1] ?? '';
    const decoded = encoded.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
    expect(JSON.parse(decoded)).toEqual({ text });
  });
});
