// @vitest-environment jsdom
import { Component, h } from 'preact';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import { describe, expect, it, vi } from 'vitest';
import { ErrorBoundary, Router } from '../router.js';
import type { ErrorBoundaryProps, ErrorFallbackProps, RouteDefinition, RouteErrorProps, RouterProps } from '../router.js';
import { mountRoute } from '../testing.js';
import { app, find, go, mount, screen, settle, setupRouterTests, Shell, text } from './router-fixture.js';

setupRouterTests();

const Fallback = ({ error, reset }: ErrorFallbackProps) => h('div', { role: 'alert' }, `caught ${String(error)}`, h('button', { onClick: reset }, 'Retry'));

/** Throws while `broken` is true. */
let broken = true;
const Fragile = () => {
  if (broken) throw new Error('boom');
  return h('p', null, 'fine');
};

const boundary = (props: Partial<ErrorBoundaryProps>) => mountRoute<ErrorBoundaryProps>(ErrorBoundary, { route: '/', props: { fallback: Fallback, ...props } });

describe('ErrorBoundary', () => {
  it('shows the fallback, tells onError once, and reset renders the children again', async () => {
    broken = true;
    const onError = vi.fn();
    const page = boundary({ onError, children: h(Fragile, null) });
    await settle();
    expect(page.container.textContent).toBe('caught Error: boomRetry');
    expect(onError.mock.calls).toEqual([[new Error('boom'), { phase: 'render' }]]);
    page.container.querySelector('button')!.click();
    await settle();
    expect(page.container.textContent).toContain('caught');
    expect(onError).toHaveBeenCalledTimes(2);
    broken = false;
    page.container.querySelector('button')!.click();
    await settle();
    expect(page.container.textContent).toBe('fine');
    page.unmount();
  });

  it('catches effects and lifecycle methods, and any value', async () => {
    const InEffect = () => {
      useEffect(() => { throw undefined; }, []);
      return null;
    };
    const InLayoutEffect = () => {
      useLayoutEffect(() => { throw 'layout'; }, []);
      return null;
    };
    class InMount extends Component {
      override componentDidMount(): void {
        throw new Error('mount');
      }
      override render(): ComponentChildren {
        return null;
      }
    }
    for (const [Broken, expected] of [[InEffect, 'undefined'], [InLayoutEffect, 'layout'], [InMount, 'Error: mount']] as const) {
      const page = boundary({ children: h(Broken as typeof InMount, null) });
      await vi.waitFor(() => expect(page.container.textContent).toBe(`caught ${expected}Retry`));
      page.unmount();
    }
  });

  it('does not see the error of an event handler', async () => {
    const page = boundary({ children: h('button', { onClick: () => { throw new Error('click'); } }, 'Go') });
    page.container.querySelector('button')!.click();
    await settle();
    expect(page.container.textContent).toBe('Go');
    expect(app.unhandled).toEqual([new Error('click')]);
    page.unmount();
  });

  it('clears the error when resetKey changes, and only then', async () => {
    broken = true;
    const props = { fallback: Fallback, children: h(Fragile, null) };
    const page = boundary({ ...props, resetKey: 1 });
    await settle();
    broken = false;
    page.rerender({ ...props, resetKey: 1 });
    expect(page.container.textContent).toContain('caught');
    page.rerender({ ...props, resetKey: 2 });
    expect(page.container.textContent).toBe('fine');
    broken = true;
    page.rerender({ ...props, children: h(Fragile, null), resetKey: 3 });
    await settle();
    expect(page.container.textContent).toContain('caught');
    page.unmount();
  });

  it('hands an error of the fallback to the boundary above, at once or later', async () => {
    broken = true;
    const Late = () => {
      const [failing, fail] = useState(false);
      if (failing) throw new Error('later');
      return h('button', { onClick: () => fail(true) }, 'Fail');
    };
    const Bad = () => { throw new Error('fallback'); };
    for (const [fallback, expected] of [[Bad, 'fallback'], [Late, 'later']] as const) {
      const onError = vi.fn();
      const page = boundary({ children: h(ErrorBoundary, { fallback, onError }, h(Fragile, null)) });
      await settle();
      if (fallback === Late) page.container.querySelector('button')!.click();
      await settle();
      expect(page.container.textContent).toBe(`caught Error: ${expected}Retry`);
      expect(onError.mock.calls.map(([error]) => (error as Error).message)).toEqual(['boom']);
      page.unmount();
    }
  });

  it('keeps the fallback when the collector itself throws', async () => {
    broken = true;
    const page = boundary({ onError: () => { throw new Error('collector'); }, children: h(Fragile, null) });
    await settle();
    expect(page.container.textContent).toBe('caught Error: boomRetry');
    expect(app.unhandled).toEqual([new Error('collector')]);
    page.unmount();
  });
});

describe('an error of a screen', () => {
  const RouteError = ({ error, reset, params }: RouteErrorProps) => h('div', { role: 'alert' }, `global ${params['id']} ${String(error)}`, h('button', { onClick: reset }, 'Retry'));
  const Own = ({ error }: RouteErrorProps) => h('p', null, `own ${String(error)}`);
  const routes: readonly RouteDefinition[] = [
    { pattern: '/', component: screen('Home'), layouts: [Shell] },
    { pattern: '/a/:id', component: Fragile, layouts: [Shell] },
    { pattern: '/own', component: Fragile, layouts: [Shell], error: Own },
  ];

  it('stays inside the layouts, with the fallback of the Router or of the route', async () => {
    broken = true;
    const onError = vi.fn();
    mount('/', routes, { error: RouteError, onError });
    const shell = find('#shell');
    await go('/a/1');
    expect(text()).toBe('global 1 Error: boomRetry');
    expect(find('#shell')).toBe(shell);
    expect(onError.mock.calls).toEqual([[new Error('boom'), { pattern: '/a/:id', phase: 'render' }]]);
    await go('/own');
    expect(text()).toBe('own Error: boom');
    expect(onError).toHaveBeenCalledTimes(2);
    await go('/');
    expect(text()).toBe('Home');
    expect(find('#shell')).toBe(shell);
  });

  it('is cleared by reset and by a navigation, to the same route too', async () => {
    broken = true;
    mount('/a/1', routes, { error: RouteError });
    await settle();
    expect(text()).toContain('global 1');
    broken = false;
    find('button').click();
    await settle();
    expect(text()).toBe('fine');
    broken = true;
    await go('/a/2');
    expect(text()).toContain('global 2');
    broken = false;
    await go('/a/3');
    expect(text()).toBe('fine');
  });

  it('covers notFound, without a pattern', async () => {
    broken = true;
    const onError = vi.fn();
    mount('/nothing', routes, { notFound: Fragile, error: Own, onError });
    await settle();
    expect(text()).toBe('own Error: boom');
    expect(onError).toHaveBeenCalledWith(new Error('boom'), { pattern: undefined, phase: 'render' });
  });

  it('renders nothing with onError alone, and goes up as before with neither', async () => {
    broken = true;
    mount('/own', [{ pattern: '/own', component: Fragile, layouts: [Shell] }], { onError: vi.fn() });
    await settle();
    expect(find('#shell').innerHTML).toBe('<input>');
    app.page?.unmount();
    expect(() => mount('/a/1', routes)).toThrow('boom');
  });

  it('moves the focus to the title when reset makes a screen render again', async () => {
    broken = true;
    const Heading = () => {
      if (broken) throw new Error('boom');
      return h('h1', null, 'Healthy');
    };
    const list: readonly RouteDefinition[] = [
      { pattern: '/', component: screen('Home') },
      { pattern: '/a', component: Heading, layouts: [Shell] },
    ];
    mount('/', list, { error: RouteError });
    await go('/a');
    expect(text()).toBe('global undefined Error: boomRetry');
    expect(document.activeElement).toBe(document.body);
    broken = false;
    find('button').click();
    await settle();
    const heading = find('h1');
    expect(heading.textContent).toBe('Healthy');
    expect(heading.tagName).toBe('H1');
    expect(document.activeElement).toBe(heading);
  });

  it('moves the focus to the title when reset works at mount too', async () => {
    broken = true;
    const Heading = () => {
      if (broken) throw new Error('boom');
      return h('h1', null, 'Healthy');
    };
    mount('/a', [{ pattern: '/a', component: Heading, layouts: [Shell] }], { error: RouteError });
    await settle();
    expect(text()).toBe('global undefined Error: boomRetry');
    expect(document.activeElement).toBe(document.body);
    broken = false;
    find('button').click();
    await settle();
    const heading = find('h1');
    expect(heading.textContent).toBe('Healthy');
    expect(document.activeElement).toBe(heading);
  });

  it('keeps the focus where it is on reset when focusTitle is false or the navigation says focus false', async () => {
    broken = true;
    const Heading = () => {
      if (broken) throw new Error('boom');
      return h('h1', null, 'Healthy');
    };
    const list: readonly RouteDefinition[] = [
      { pattern: '/', component: screen('Home') },
      { pattern: '/a', component: Heading, layouts: [Shell] },
    ];
    for (const [props, options] of [
      [{ focusTitle: false }, undefined],
      [{}, { focus: false }],
    ] as const) {
      app.page?.unmount();
      mount('/', list, { error: RouteError, ...props });
      await go('/a', options);
      broken = false;
      find('button').click();
      await settle();
      expect(text()).toBe('Healthy');
      expect(document.activeElement).toBe(document.body);
      broken = true;
      app.page?.unmount();
    }
  });

  it('tells onError once for a screen error even with a boundary outside the Router', async () => {
    broken = true;
    const onError = vi.fn();
    const external = vi.fn();
    const App = (props: RouterProps) =>
      h(ErrorBoundary, { fallback: Fallback, onError: external }, h(Router, props));
    const page = mountRoute<RouterProps>(App, { route: '/a/1', props: { routes, error: RouteError, onError } });
    await settle();
    expect(page.container.textContent).toBe('global 1 Error: boomRetry');
    expect(onError.mock.calls).toEqual([[new Error('boom'), { pattern: '/a/:id', phase: 'render' }]]);
    expect(external).not.toHaveBeenCalled();
    page.unmount();
  });

  it('catches an error of a layout with the error of the Router, outside all the layouts, and reset works', async () => {
    broken = true;
    const onError = vi.fn();
    const BadLayout = ({ children }: { readonly children?: ComponentChildren }) => {
      if (broken) throw new Error('boom');
      return h('div', { id: 'inner' }, children);
    };
    const LayoutError = ({ error, reset }: RouteErrorProps) =>
      h('div', { role: 'alert' }, `layout ${String(error)}`, h('button', { onClick: reset }, 'Retry'));
    mount('/x', [{ pattern: '/x', component: screen('X'), layouts: [Shell, BadLayout] }], { error: LayoutError, onError });
    await settle();
    expect(text()).toBe('layout Error: boomRetry');
    // Healthy outer layouts unmount too, since the whole layout tree failed.
    expect(app.page?.container.querySelector('#shell')).toBeNull();
    expect(app.page?.container.querySelector('#inner')).toBeNull();
    broken = false;
    find('button').click();
    await settle();
    expect(text()).toBe('X');
    expect(app.page?.container.querySelector('#shell')).not.toBeNull();
    expect(app.page?.container.querySelector('#inner')).not.toBeNull();
    expect(onError.mock.calls).toEqual([[new Error('boom'), { pattern: '/x', phase: 'render' }]]);
  });

  it('lets an ErrorBoundary inside a layout catch its own error without the Router taking it', async () => {
    const local = vi.fn();
    const routerError = vi.fn();
    const Throws = () => {
      throw new Error('local');
    };
    const Guarded = ({ children }: { readonly children?: ComponentChildren }) =>
      h(
        'div',
        { id: 'guarded' },
        h(ErrorBoundary, { fallback: ({ error }: ErrorFallbackProps) => h('p', null, `local ${String(error)}`), onError: local }, h(Throws, null)),
        children,
      );
    mount('/home', [{ pattern: '/home', component: screen('Home'), layouts: [Guarded] }], { error: RouteError, onError: routerError });
    await settle();
    expect(text()).toBe('local Error: localHome');
    expect(app.page?.container.querySelector('#guarded')).not.toBeNull();
    expect(local.mock.calls).toEqual([[new Error('local'), { phase: 'render' }]]);
    expect(routerError).not.toHaveBeenCalled();
  });

  it('of a layout goes to the boundary around the Router when the Router has no error or onError', async () => {
    broken = true;
    const external = vi.fn();
    const BadLayout = () => h(Fragile, null);
    const App = (props: RouterProps) =>
      h(ErrorBoundary, { fallback: Fallback, onError: external }, h(Router, props));
    const page = mountRoute<RouterProps>(App, { route: '/x', props: { routes: [{ pattern: '/x', component: screen('X'), layouts: [BadLayout] }] } });
    await settle();
    expect(page.container.textContent).toBe('caught Error: boomRetry');
    expect(external.mock.calls).toEqual([[new Error('boom'), { phase: 'render' }]]);
    page.unmount();
  });
});
