import { afterEach, describe, expect, it, vi } from 'vitest';
import { isDark, onSystemTheme, THEME_ATTRS, THEME_KEY, THEME_SCRIPT, THEME_TOGGLE_SCRIPT, toggleTheme } from '../src/theme.js';

interface Visit {
  /** What the browser has saved under `tupik-theme`. */
  readonly saved?: string;
  readonly systemDark?: boolean;
  readonly storageBlocked?: boolean;
}

const DARK_QUERY = '(prefers-color-scheme: dark)';
const TOGGLE_SELECTOR = '[data-theme-toggle]';

/**
 * The few browser globals the theme code touches, with `<html>` as the server sends it. Each call replaces them, so run
 * the code under test before the next visit. The fakes answer only the media query, selector and key a browser would.
 */
function visit({ saved, systemDark = false, storageBlocked = false }: Visit = {}) {
  const root = { dataset: { theme: THEME_ATTRS['data-theme'] } };
  const stored = new Map<string, string>(saved === undefined ? [] : [['tupik-theme', saved]]);
  const pressed = new Map<string, string>();
  const button = {
    setAttribute: (name: string, value: string) => pressed.set(name, value),
    closest: (selector: string): unknown => (selector === TOGGLE_SELECTOR ? button : null),
  };
  const outside = { closest: (selector: string): unknown => (selector === TOGGLE_SELECTOR ? null : outside) };
  const page = new EventTarget();
  const system = Object.assign(new EventTarget(), { matches: systemDark });
  const blocked = () => {
    throw new Error('storage is blocked');
  };
  vi.stubGlobal('document', {
    documentElement: root,
    addEventListener: page.addEventListener.bind(page),
    querySelectorAll: (selector: string) => (selector === TOGGLE_SELECTOR ? [button] : []),
  });
  vi.stubGlobal('matchMedia', (query: string) => (query === DARK_QUERY ? system : Object.assign(new EventTarget(), { matches: false })));
  vi.stubGlobal('localStorage', {
    getItem: storageBlocked ? blocked : (key: string) => stored.get(key) ?? null,
    setItem: storageBlocked ? blocked : (key: string, value: string) => stored.set(key, value),
  });
  return {
    root,
    stored,
    pressed,
    run: (script: string) => {
      new Function(script)();
    },
    ready: () => page.dispatchEvent(new Event('DOMContentLoaded')),
    /** A click on the toggle button, or on something outside it. */
    click: (onToggle = true) => {
      const event = new Event('click');
      Object.defineProperty(event, 'target', { value: onToggle ? button : outside });
      page.dispatchEvent(event);
    },
    setSystemDark: (matches: boolean) => {
      system.matches = matches;
      system.dispatchEvent(new Event('change'));
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('theme before the first paint', () => {
  it('uses the key of @tupik/ui', () => {
    expect(THEME_KEY).toBe('tupik-theme');
  });

  it.each(['light', 'dark', 'auto'])('applies the saved theme: %s', (saved) => {
    const page = visit({ saved, systemDark: saved === 'light' });
    page.run(THEME_SCRIPT);
    expect(page.root.dataset.theme).toBe(saved);
  });

  it.each([true, false])('follows the system when nothing is saved (dark: %s)', (systemDark) => {
    const page = visit({ systemDark });
    page.run(THEME_SCRIPT);
    expect(page.root.dataset.theme).toBe('auto');
    expect(isDark()).toBe(systemDark);
  });

  it('ignores an unknown value and blocked storage', () => {
    for (const options of [{ saved: 'purple' }, { storageBlocked: true }]) {
      const page = visit(options);
      page.run(THEME_SCRIPT);
      expect(page.root.dataset.theme).toBe('auto');
    }
  });
});

describe('theme toggle', () => {
  it.each([true, false])('starts from what the visitor sees and saves each choice (system dark: %s)', (systemDark) => {
    const page = visit({ systemDark });
    const [first, second] = systemDark ? ['light', 'dark'] : ['dark', 'light'];
    expect(toggleTheme()).toBe(!systemDark);
    expect(page.root.dataset.theme).toBe(first);
    expect(page.stored.get('tupik-theme')).toBe(first);
    expect(toggleTheme()).toBe(systemDark);
    expect(page.stored.get('tupik-theme')).toBe(second);
  });

  it('a saved choice survives the next load, whatever the system says', () => {
    visit({ systemDark: true });
    toggleTheme();
    const saved = localStorage.getItem('tupik-theme');
    const next = visit({ systemDark: true, ...(saved === null ? {} : { saved }) });
    next.run(THEME_SCRIPT);
    expect(next.root.dataset.theme).toBe('light');
    expect(isDark()).toBe(false);
  });

  it('still switches the page when storage is blocked', () => {
    const page = visit({ storageBlocked: true });
    expect(toggleTheme()).toBe(true);
    expect(page.root.dataset.theme).toBe('dark');
  });

  it('reports system changes until it is stopped', () => {
    const page = visit();
    const listener = vi.fn();
    const stop = onSystemTheme(listener);
    page.setSystemDark(true);
    stop();
    page.setSystemDark(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('the inline toggle switches, saves and keeps aria-pressed right', () => {
    const page = visit({ systemDark: true });
    page.run(THEME_TOGGLE_SCRIPT);
    page.ready();
    expect(page.pressed.get('aria-pressed')).toBe('true');
    page.setSystemDark(false);
    expect(page.pressed.get('aria-pressed')).toBe('false');
    page.click(false);
    expect(page.stored.size).toBe(0);
    page.click();
    expect(page.root.dataset.theme).toBe('dark');
    expect(page.stored.get('tupik-theme')).toBe('dark');
    expect(page.pressed.get('aria-pressed')).toBe('true');
    page.click();
    expect(page.stored.get('tupik-theme')).toBe('light');
  });

  it('the inline toggle still switches the page when storage is blocked', () => {
    const page = visit({ storageBlocked: true });
    page.run(THEME_TOGGLE_SCRIPT);
    page.click();
    expect(page.root.dataset.theme).toBe('dark');
    expect(page.pressed.get('aria-pressed')).toBe('true');
  });
});
