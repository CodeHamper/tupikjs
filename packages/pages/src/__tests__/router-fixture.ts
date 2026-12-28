import { h } from 'preact';
import { afterEach, beforeEach, vi } from 'vitest';
import { Router, useRouter } from '../router.js';
import type { LayoutProps, RouteComponent, RouteDefinition, RouteProps, RouterProps, RouterState } from '../router.js';
import { mountRoute } from '../testing.js';
import type { MountedRoute } from '../testing.js';

/** What the tests of the Router share: the page on show, the router seen from inside it and errors nobody handled. */
export const app = {
  page: undefined as MountedRoute<RouterProps> | undefined,
  router: undefined as unknown as RouterState,
  /** Errors that reached `window` and promises that rejected with nobody waiting. */
  unhandled: [] as unknown[],
};

const onRejection = (reason: unknown): void => void app.unhandled.push(reason);
const onError = (event: ErrorEvent): void => {
  event.preventDefault();
  app.unhandled.push(event.error);
};

export function setupRouterTests(): void {
  beforeEach(() => {
    history.replaceState(null, '', '/start');
    document.title = 'Before';
    document.body.replaceChildren();
    app.unhandled = [];
    vi.stubGlobal('scrollTo', vi.fn());
    process.on('unhandledRejection', onRejection);
    window.addEventListener('error', onError);
  });
  afterEach(async () => {
    app.page?.unmount();
    app.page = undefined;
    await settle();
    process.off('unhandledRejection', onRejection);
    window.removeEventListener('error', onError);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
}

/** Lets Preact flush, twice: a render may schedule another. */
export async function settle(): Promise<void> {
  for (let turn = 0; turn < 3; turn += 1) await new Promise((resolve) => setTimeout(resolve, 0));
}

export function mount(route: string, routes: readonly RouteDefinition[], props: Partial<RouterProps> = {}): void {
  app.page = mountRoute<RouterProps>(Router, { route, props: { routes, ...props } });
}

export async function go(...args: Parameters<RouterState['navigate']>): Promise<void> {
  app.router.navigate(...args);
  await settle();
}

export async function travel(delta: number): Promise<void> {
  const arrived = new Promise((resolve) => window.addEventListener('popstate', resolve, { once: true }));
  history.go(delta);
  await arrived;
  await settle();
}

export const text = (): string => app.page?.container.textContent ?? '';
export const find = <T extends HTMLElement = HTMLElement>(selector: string): T => app.page!.container.querySelector<T>(selector)!;

/** Keeps the router of the last render, from a layout or a screen. */
export function Probe(): null {
  app.router = useRouter();
  return null;
}

export const screen =
  (name: string) =>
  ({ params }: RouteProps) =>
    h('main', null, h('h1', null, name), h(Probe, null), Object.values(params).join());

/** A layout that keeps what is typed in it while it stays mounted. */
export const Shell = ({ children }: LayoutProps) => h('div', { id: 'shell' }, h('input', null), h(Probe, null), children);

export const Loading = ({ pathname }: RouteProps) => h('p', { role: 'status' }, `loading ${pathname}`);

/** A loader the test answers by hand, call by call. */
export function controlled() {
  const calls: { resolve: (loaded: RouteComponent | { default: RouteComponent }) => void; reject: (error: unknown) => void }[] = [];
  const lazy = vi.fn(() => new Promise<RouteComponent | { default: RouteComponent }>((resolve, reject) => void calls.push({ resolve, reject })));
  return {
    lazy,
    resolve: async (component: RouteComponent, call = calls.length - 1) => {
      calls[call]!.resolve({ default: component });
      await settle();
    },
    reject: async (error: unknown, call = calls.length - 1) => {
      calls[call]!.reject(error);
      await settle();
    },
  };
}
