import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { I18nManager, Text as NativeText, View, useWindowDimensions } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { DIRECTIONAL, TEXT_MARKS } from '../icon.js';
import type { IconName } from '../icon.js';
import { makeStyles, useTheme } from '../theme.js';
import type { TextTone } from './Text.js';
import { toneColor } from './tones.js';

/** Size of an icon: 16, 20 and 24 dp, for the texts `caption` and `small`, `body`, and `title`. */
export type IconSize = 'sm' | 'md' | 'lg';

export interface IconProps {
  /** Name of the icon, the same as in `@tupik/ui-icons`. */
  name: IconName;
  /** Side of the icon: a step or a number of dp. It grows with the font size of the system, like the text next to it. */
  size?: IconSize | number;
  /** Semantic colour, the same names as in `Text`. */
  tone?: TextTone;
  /** Colour of the theme that has no tone, as `colors.onPrimary`. Wins over `tone`. */
  color?: string;
  /** Accessible name, for an icon that says something no text says. Without it, the icon is hidden from assistive technology. */
  label?: string;
  style?: StyleProp<ViewStyle>;
}

const SIZES: Readonly<Record<IconSize, number>> = { sm: 16, md: 20, lg: 24 };

/** The width of the strokes of the web, on the 24 by 24 grid. */
const STROKE = 1.75;

/** Text can grow to three times its size; an icon that did would not fit a 44 dp target. */
const MAX_SCALE = 1.6;

const useStyles = makeStyles(() => ({
  icon: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  mirrored: { transform: [{ scaleX: -1 }] },
  mark: { textAlign: 'center', fontWeight: '600' },
}));

const reported = new Set<IconName>();

/** One icon of the Tupik UI set. */
export function Icon({ name, size = 'md', tone = 'default', color, label, style }: IconProps): ReactNode {
  const styles = useStyles();
  const { colors, icons: Renderer } = useTheme();
  const { fontScale } = useWindowDimensions();
  const side = (typeof size === 'number' ? size : SIZES[size]) * Math.min(Math.max(fontScale, 1), MAX_SCALE);
  const paint = color ?? toneColor(colors, tone);
  const mark = TEXT_MARKS[name];
  const missing = Renderer === undefined && mark === undefined;

  useEffect(() => {
    if (!missing || reported.has(name)) return;
    reported.add(name);
    console.error(
      `@tupik/ui-native: the icon "${name}" was left blank, because the theme has nothing to draw it with. Install ` +
        "react-native-svg and write <ThemeProvider icons={svgIcons}>, with svgIcons from '@tupik/ui-native/icons'.",
    );
  }, [missing, name]);

  return (
    <View
      {...(label === undefined ? { 'aria-hidden': true } : { accessible: true, role: 'img' as const, 'aria-label': label })}
      style={[styles.icon, { width: side, height: side }, I18nManager.isRTL && DIRECTIONAL.has(name) && styles.mirrored, style]}
    >
      {Renderer !== undefined ? (
        <Renderer name={name} size={side} color={paint} strokeWidth={STROKE} />
      ) : mark === undefined ? null : (
        // The box already follows the font size of the system.
        <NativeText allowFontScaling={false} style={[styles.mark, { color: paint, fontSize: side, lineHeight: side }]}>
          {mark}
        </NativeText>
      )}
    </View>
  );
}
