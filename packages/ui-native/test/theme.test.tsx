import { act, render, screen } from '@testing-library/react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { describe, expect, it, vi } from 'vitest';
import { ThemeProvider, brands, makeStyles, ptBRMessages, useReduceMotion, useTheme } from '../src/index.js';
import type { Theme, ThemeProviderProps } from '../src/index.js';
import { colors } from '../src/tokens.js';
import { media } from './setup.js';

const DARK = '(prefers-color-scheme: dark)';

function readTheme(props: Omit<ThemeProviderProps, 'children'>): Theme {
  let theme: Theme | undefined;
  function Probe(): null {
    theme = useTheme();
    return null;
  }
  render(
    <ThemeProvider {...props}>
      <Probe />
    </ThemeProvider>,
  );
  if (theme === undefined) throw new Error('not rendered');
  return theme;
}

describe('ThemeProvider', () => {
  it('uses the scheme it is given', () => {
    expect(readTheme({ scheme: 'light' }).colors).toEqual(colors.light);
    expect(readTheme({ scheme: 'dark' }).colors).toEqual(colors.dark);
  });

  it('follows the system with auto, the default', () => {
    expect(readTheme({}).scheme).toBe('light');
    media.add(DARK);
    try {
      expect(readTheme({}).scheme).toBe('dark');
      expect(readTheme({ scheme: 'light' }).scheme).toBe('light');
    } finally {
      media.delete(DARK);
    }
  });

  it('applies each brand preset in both schemes', () => {
    const primaries = brands.flatMap((brand) => [
      readTheme({ scheme: 'light', brand }).colors.primary,
      readTheme({ scheme: 'dark', brand }).colors.primary,
    ]);
    expect(new Set(primaries).size).toBe(brands.length * 2);
  });

  it('takes colours of its own for one scheme without touching the other', () => {
    const own = { light: { primary: '#123456' } };
    expect(readTheme({ scheme: 'light', colors: own }).colors).toEqual({ ...colors.light, primary: '#123456' });
    expect(readTheme({ scheme: 'dark', colors: own }).colors).toEqual(colors.dark);
  });

  it('fills insets, fonts and messages that were left out', () => {
    const theme = readTheme({ insets: { bottom: 34 }, fonts: { sans: 'Archivo' }, messages: { close: 'Dismiss' } });
    expect(theme.insets).toEqual({ top: 0, right: 0, bottom: 34, left: 0 });
    expect(theme.fonts).toEqual({ sans: 'Archivo', display: 'Archivo', mono: 'monospace' });
    expect(theme.messages.close).toBe('Dismiss');
    expect(theme.messages.nextMonth).toBe('Next month');
    expect(theme.messages.results(1)).toBe('1 result');
    expect(ptBRMessages.results(1)).toBe('1 resultado');
    expect(ptBRMessages.results(2)).toBe('2 resultados');
  });

  it('keeps the same theme object when inline props have the same content', () => {
    const seen = new Set<Theme>();
    function Probe(): null {
      seen.add(useTheme());
      return null;
    }
    const tree = (primary: string): React.ReactElement => (
      <ThemeProvider scheme="light" insets={{ top: 10 }} colors={{ light: { primary } }} messages={{ close: 'X' }}>
        <Probe />
      </ThemeProvider>
    );
    const { rerender } = render(tree('#111111'));
    rerender(tree('#111111'));
    expect(seen.size).toBe(1);
    rerender(tree('#222222'));
    expect(seen.size).toBe(2);
  });

  it('says what to do when the provider is missing', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    function Orphan(): null {
      useTheme();
      return null;
    }
    expect(() => render(<Orphan />)).toThrow(/Wrap the root of the app in <ThemeProvider>/);
  });
});

describe('makeStyles', () => {
  it('builds the styles once per theme', () => {
    const factory = vi.fn((theme: Theme) => ({ box: { backgroundColor: theme.colors.surface } }));
    const useStyles = makeStyles(factory);
    function Box(): React.ReactElement {
      const styles = useStyles();
      return <View testID={String(StyleSheet.flatten(styles.box)?.backgroundColor)} />;
    }
    const tree = (scheme: 'light' | 'dark'): React.ReactElement => (
      <ThemeProvider scheme={scheme}>
        <Box />
        <Box />
      </ThemeProvider>
    );
    const { rerender } = render(tree('light'));
    expect(factory).toHaveBeenCalledTimes(1);
    rerender(tree('dark'));
    expect(factory).toHaveBeenCalledTimes(2);
    expect(screen.getAllByTestId(colors.dark.surface)).toHaveLength(2);
  });
});

describe('useReduceMotion', () => {
  function Probe(): React.ReactElement {
    return <View testID={useReduceMotion() ? 'reduced' : 'full'} />;
  }

  it('reads the setting and follows it', async () => {
    let change: (value: boolean) => void = () => undefined;
    const remove = vi.fn();
    vi.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    vi.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((_, handler) => {
      change = handler as typeof change;
      return { remove } as unknown as ReturnType<typeof AccessibilityInfo.addEventListener>; // only remove() is used
    });
    const { unmount } = render(<Probe />);
    expect(await screen.findByTestId('reduced')).toBeTruthy();
    act(() => change(false));
    expect(screen.getByTestId('full')).toBeTruthy();
    unmount();
    expect(remove).toHaveBeenCalledOnce();
    change(true); // a late event after the unmount is ignored
  });

  it('keeps motion on when the platform cannot answer', async () => {
    vi.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockRejectedValue(new Error('no'));
    render(<Probe />);
    await act(async () => undefined);
    expect(screen.getByTestId('full')).toBeTruthy();
  });
});
