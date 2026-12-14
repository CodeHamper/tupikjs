import * as preact from 'preact';
import { h } from 'preact';
import { renderToString } from 'preact-render-to-string';
import { describe, expect, it, vi } from 'vitest';
import { hydrateIslands } from '../client.js';
import { collectIslands, island } from '../island.js';
import { defaultDocument, renderPage } from '../render.js';

vi.mock('preact', async (importOriginal) => {
  const actual = await importOriginal<typeof import('preact')>();
  return { ...actual, hydrate: vi.fn(), render: vi.fn() };
});

function fakeElement(dataset: Record<string, string>): HTMLElement {
  // Mounting only reads and writes dataset on these test elements.
  return { dataset: { ...dataset } } as unknown as HTMLElement;
}

function fakeRoot(elements: readonly HTMLElement[]): ParentNode {
  return { querySelectorAll: () => [...elements] as unknown as NodeListOf<HTMLElement> } as unknown as ParentNode;
}

describe("island hydrate: 'only'", () => {
  it('writes the marker and the props without rendering the component on the server', () => {
    let rendered = 0;
    const Chart = island('Chart', ({ points }: { points: number[] }) => ((rendered += 1), h('canvas', null, points.length)), { hydrate: 'only' });
    const collected = collectIslands(() => renderToString(h(Chart, { points: [1, 2] })));

    expect(rendered).toBe(0);
    expect(collected.result).toBe('<tupik-island data-island="Chart" data-props="{&quot;points&quot;:[1,2]}" data-hydrate="only"></tupik-island>');
    expect(collected.islands).toEqual(new Set(['Chart']));
  });

  it('never touches a component that reads browser globals at render', () => {
    const Width = island('Width', () => h('b', null, (globalThis as unknown as { window: { innerWidth: number } }).window.innerWidth), { hydrate: 'only' });

    expect(() => collectIslands(() => renderToString(h(Width, {})))).not.toThrow();
  });

  it('still refuses props the client could not rebuild, and nesting', () => {
    const Only = island('Only', (_props: { run?: () => void }) => null, { hydrate: 'only' });
    const Outer = island('Outer', () => h('div', null, h(Only, {})));

    expect(() => collectIslands(() => renderToString(h(Only, { run: () => undefined })))).toThrow(/prop "run" is a function/);
    expect(() => collectIslands(() => renderToString(h(Outer, {})))).toThrow(/"Only" is rendered inside island "Outer"/);
  });

  it('ships the client entry on a page whose only island is client-only', () => {
    const Only = island('Only', () => h('i', null, 'x'), { hydrate: 'only' });
    const html = renderPage((() => h(Only, {})) as never, {}, { title: 't', lang: 'en', assets: { scripts: ['/client.js'] }, document: defaultDocument });

    expect(html).toContain('<script type="module" src="/client.js"></script>');
    expect(html).not.toContain('<i>');
  });

  it('keeps the other strategies as they were', () => {
    const Load = island('Load', () => h('i', null, 'x'));
    const Idle = island('Idle', () => h('i', null, 'x'), { hydrate: 'idle' });

    expect(collectIslands(() => renderToString(h(Load, {}))).result).toBe('<tupik-island data-island="Load" data-props="{}"><i>x</i></tupik-island>');
    expect(collectIslands(() => renderToString(h(Idle, {}))).result).toBe(
      '<tupik-island data-island="Idle" data-props="{}" data-hydrate="idle"><i>x</i></tupik-island>',
    );
    expect(() => island('Bad', () => null, { hydrate: 'never' as 'load' })).toThrow(/hydrate must be one of load, idle, visible, media, only/);
  });

  it('mounts a client-only island with render, at once, and hydrates the others', async () => {
    const hydrate = vi.mocked(preact.hydrate);
    const render = vi.mocked(preact.render);
    hydrate.mockClear();
    render.mockClear();
    const OnlyComponent = () => null;
    const LoadComponent = () => null;
    const only = fakeElement({ island: 'Only', props: '{"n":1}', hydrate: 'only' });
    const load = fakeElement({ island: 'Load', props: '{}' });

    const count = await hydrateIslands(
      { './islands/Only.tsx': async () => ({ default: island('Only', OnlyComponent, { hydrate: 'only' }) }), './islands/Load.tsx': { default: island('Load', LoadComponent) } },
      fakeRoot([only, load]),
    );

    expect(count).toBe(2);
    expect(render).toHaveBeenCalledOnce();
    expect(render).toHaveBeenCalledWith(expect.objectContaining({ type: OnlyComponent, props: { n: 1 } }), only);
    expect(hydrate).toHaveBeenCalledOnce();
    expect(hydrate).toHaveBeenCalledWith(expect.objectContaining({ type: LoadComponent }), load);
    expect(only.dataset.hydrated).toBe('');
  });
});
