import { createContext, useContext, useMemo } from 'react';
import type { ReactNode } from 'react';
import { Platform, StyleSheet, useColorScheme } from 'react-native';
import type { ImageStyle, TextStyle, ViewStyle } from 'react-native';
import type { IconRenderer } from './icon.js';
import { enMessages } from './messages.js';
import type { Messages } from './messages.js';
import { useReduceMotion } from './motion.js';
import { fontSizes, motion, radius, resolveColors, shadows, space } from './tokens.js';
import type { Brand, ColorScheme, ShadowName, ThemeColors } from './tokens.js';

/** `auto` follows the appearance chosen in the system. */
export type SchemePreference = ColorScheme | 'auto';

/** Font families, by the name they were loaded with. `undefined` is the system font. */
export interface ThemeFonts {
  sans: string | undefined;
  /** Titles. Falls back to `sans`. */
  display: string | undefined;
  mono: string | undefined;
}

/** Space taken by the system on each edge: status bar, home indicator, navigation bar. */
export interface ThemeInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** What `useTheme()` returns. The object is stable until an input of the provider changes. */
export interface Theme {
  /** The scheme on screen, after `auto` is resolved. */
  scheme: ColorScheme;
  brand: Brand;
  colors: ThemeColors;
  space: typeof space;
  radius: typeof radius;
  fontSizes: typeof fontSizes;
  shadows: Readonly<Record<ShadowName, string>>;
  motion: typeof motion & {
    /** The person asked the system for less motion: skip decorative animation. */
    reduced: boolean;
  };
  fonts: ThemeFonts;
  insets: ThemeInsets;
  /** Draws the icons. Without it, the components use a text mark for the few icons of their own. */
  icons: IconRenderer | undefined;
  /** BCP 47 tag used to format dates. */
  locale: string;
  messages: Messages;
}

export interface ThemeProviderProps {
  children: ReactNode;
  /** `light`, `dark` or `auto` (the system setting). */
  scheme?: SchemePreference;
  /** Brand preset, the same names as `data-brand` on the web. */
  brand?: Brand;
  /** Colours that replace the preset in each scheme, for a brand that is not one of the presets. */
  colors?: { readonly [S in ColorScheme]?: Partial<ThemeColors> };
  /** Families already loaded by the app (expo-font, for example). The system font is used without them. */
  fonts?: Partial<ThemeFonts>;
  /** Safe area of the screen. Pass the value of your safe-area library; sheets and toasts keep out of it. */
  insets?: Partial<ThemeInsets>;
  /**
   * Draws the icons: `svgIcons` of `@tupik/ui-native/icons`, which needs `react-native-svg`. Without it, the components
   * use a text mark for the few icons of their own.
   */
  icons?: IconRenderer;
  /** BCP 47 tag used to format dates. */
  locale?: string;
  /** Text the components write by themselves. */
  messages?: Partial<Messages>;
}

const ThemeContext = createContext<Theme | undefined>(undefined);

const MONO = Platform.select({ ios: 'Menlo', default: 'monospace' });

/** Gives the theme to every component below it. Put one at the root of the app. */
export function ThemeProvider({
  children,
  scheme: preference = 'auto',
  brand = 'signal',
  colors,
  fonts,
  insets,
  icons,
  locale = 'en-US',
  messages,
}: ThemeProviderProps): ReactNode {
  const system = useColorScheme();
  const reduced = useReduceMotion();
  const scheme: ColorScheme = preference === 'auto' ? (system === 'dark' ? 'dark' : 'light') : preference;
  const override = colors?.[scheme];
  const { sans, display = sans, mono = MONO } = fonts ?? {};
  const { top = 0, right = 0, bottom = 0, left = 0 } = insets ?? {};

  // The object props are usually written inline: the theme depends on their values, so a new object with the same
  // content does not rebuild the style sheets.
  const palette = useStable({ ...resolveColors(scheme, brand), ...override });
  const strings = useStable({ ...enMessages, ...messages });

  const theme = useMemo<Theme>(
    () => ({
      scheme,
      brand,
      colors: palette,
      space,
      radius,
      fontSizes,
      shadows: shadows[scheme],
      motion: { ...motion, reduced },
      fonts: { sans, display, mono },
      insets: { top, right, bottom, left },
      icons,
      locale,
      messages: strings,
    }),
    [scheme, brand, palette, reduced, sans, display, mono, top, right, bottom, left, icons, locale, strings],
  );
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

/** The first object with the same entries, so a memo that depends on it holds. */
function useStable<T extends object>(value: T): T {
  // The entries are the dependency: their number is fixed, because both callers spread a complete object first.
  return useMemo(() => value, Object.values(value));
}

/** The current theme. Throws outside a `ThemeProvider`. */
export function useTheme(): Theme {
  const theme = useContext(ThemeContext);
  if (theme === undefined) {
    throw new Error('@tupik/ui-native: no ThemeProvider above this component. Wrap the root of the app in <ThemeProvider>.');
  }
  return theme;
}

type NamedStyles = Record<string, ViewStyle | TextStyle | ImageStyle>;

/**
 * A hook with the styles of a component, built once per theme with `StyleSheet.create`.
 *
 * ```ts
 * const useStyles = makeStyles((theme) => ({ box: { padding: theme.space[4], backgroundColor: theme.colors.surface } }));
 * ```
 */
export function makeStyles<const T extends NamedStyles>(factory: (theme: Theme) => T): () => T {
  const cache = new WeakMap<Theme, T>();
  return function useStyles(): T {
    const theme = useTheme();
    let styles = cache.get(theme);
    if (styles === undefined) {
      styles = StyleSheet.create(factory(theme)) as T;
      cache.set(theme, styles);
    }
    return styles;
  };
}
