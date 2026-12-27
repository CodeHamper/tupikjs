import ts from 'typescript';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderPages } from '../pages-starter/index.js';

/**
 * Runs the generated ThemeToggle islands. This package does not depend on Preact or a DOM, so the source is transpiled
 * and gets a small stand-in for the two hooks it uses and for the browser globals of `src/theme.ts`, which is the real one.
 */
type Theme = 'landing' | 'dashboard';

interface ButtonProps {
  readonly onClick: () => void;
  readonly 'aria-pressed': boolean;
}

interface Mounted {
  readonly button: () => ButtonProps;
  readonly unmount: () => void;
}

function load(source: string, modules: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, jsxImportSource: 'preact' },
  });
  const exports: Record<string, unknown> = {};
  const require = (name: string): unknown => {
    if (!(name in modules)) throw new Error(`the island imports ${name}, which this test does not provide`);
    return modules[name];
  };
  new Function('exports', 'require', outputText)(exports, require);
  return exports;
}

function mount(theme: Theme): Mounted {
  const files = renderPages(theme, 'demo');
  let state: unknown;
  let started = false;
  let effect: (() => (() => void) | void) | undefined;
  const hooks = {
    useState: (initial: unknown) => {
      if (!started) state = initial;
      return [state, (next: unknown) => { state = next; }];
    },
    // Both islands have one effect that runs once, on mount.
    useEffect: (run: () => (() => void) | void, deps: readonly unknown[]) => {
      expect(deps).toEqual([]);
      effect ??= run;
    },
  };
  const jsx = (type: unknown, props: unknown) => ({ type, props });
  const component = load(files['src/islands/ThemeToggle.tsx'] ?? '', {
    'preact/hooks': hooks,
    'preact/jsx-runtime': { jsx, jsxs: jsx },
    '@tupik/pages': { island: (_name: string, render: unknown) => render },
    '../components/Icon.js': { Icon: 'icon' },
    '../theme.js': load(files['src/theme.ts'] ?? '', {}),
  })['default'] as () => { readonly type: string; readonly props: ButtonProps };
  const button = (): ButtonProps => {
    const node = component();
    expect(node.type).toBe('button');
    return node.props;
  };
  // The server and the first client render agree: the effect reads the browser only afterwards.
  expect(button()['aria-pressed']).toBe(false);
  started = true;
  const stop = effect?.();
  return { button, unmount: () => stop?.() };
}

function browser({ theme = 'auto', systemDark = false }: { readonly theme?: string; readonly systemDark?: boolean } = {}) {
  const root = { dataset: { theme } };
  const stored = new Map<string, string>();
  const system = Object.assign(new EventTarget(), { matches: systemDark });
  const page = Object.assign(new EventTarget(), { documentElement: root });
  vi.stubGlobal('document', page);
  vi.stubGlobal('matchMedia', (query: string) =>
    query === '(prefers-color-scheme: dark)' ? system : Object.assign(new EventTarget(), { matches: false }),
  );
  vi.stubGlobal('localStorage', { setItem: (key: string, value: string) => stored.set(key, value) });
  return {
    root,
    stored,
    setSystemDark: (matches: boolean) => {
      system.matches = matches;
      system.dispatchEvent(new Event('change'));
    },
    /** What the command palette of `@tupik/ui/js` sends when an option is chosen. */
    command: (value: string) => page.dispatchEvent(new CustomEvent('tk:command', { detail: { value } })),
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe.each(['landing', 'dashboard'] as const)('%s: ThemeToggle island', (theme) => {
  it.each([
    { theme: 'dark', systemDark: false, pressed: true },
    { theme: 'light', systemDark: true, pressed: false },
    { theme: 'auto', systemDark: true, pressed: true },
    { theme: 'auto', systemDark: false, pressed: false },
  ])('shows the theme of the page once mounted: $theme, system dark $systemDark', ({ pressed, ...options }) => {
    browser(options);
    expect(mount(theme).button()['aria-pressed']).toBe(pressed);
  });

  it('switches the page, saves the choice and updates the button on each click', () => {
    const { root, stored } = browser();
    const { button } = mount(theme);
    for (const next of ['dark', 'light']) {
      button().onClick();
      expect(root.dataset.theme).toBe(next);
      expect(stored.get('tupik-theme')).toBe(next);
      expect(button()['aria-pressed']).toBe(next === 'dark');
    }
  });

  it('follows the system while it is mounted', () => {
    const { setSystemDark } = browser();
    const { button, unmount } = mount(theme);
    setSystemDark(true);
    expect(button()['aria-pressed']).toBe(true);
    unmount();
    setSystemDark(false);
    expect(button()['aria-pressed']).toBe(true);
  });
});

describe('dashboard: theme action of the command palette', () => {
  it('switches the theme on its own command only, until the island is removed', () => {
    const { root, command } = browser();
    const { button, unmount } = mount('dashboard');
    command('other');
    expect(root.dataset.theme).toBe('auto');
    command('theme');
    expect(root.dataset.theme).toBe('dark');
    expect(button()['aria-pressed']).toBe(true);
    unmount();
    command('theme');
    expect(root.dataset.theme).toBe('dark');
  });
});
