import { render } from '@testing-library/react';
import type { RenderResult } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Platform } from 'react-native';
import { ThemeProvider } from '../src/index.js';
import type { ThemeProviderProps } from '../src/index.js';

/** Renders inside a light theme. */
export function renderUi(ui: ReactElement, theme: Omit<ThemeProviderProps, 'children'> = {}): RenderResult {
  return render(ui, {
    wrapper: ({ children }) => (
      <ThemeProvider scheme="light" {...theme}>
        {children}
      </ThemeProvider>
    ),
  });
}

/** Runs the native branches: only Platform.OS changes, the components are still drawn by react-native-web. */
export function onPlatform<T>(os: 'ios' | 'android', run: () => T): T {
  const before = Platform.OS;
  const set = (value: string): void => {
    Object.defineProperty(Platform, 'OS', { value, configurable: true, writable: true });
  };
  set(os);
  let result: T;
  try {
    result = run();
  } catch (error) {
    set(before);
    throw error;
  }
  if (result instanceof Promise) return result.finally(() => set(before)) as T;
  set(before);
  return result;
}
