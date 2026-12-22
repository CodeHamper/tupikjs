import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import type { IconName } from '../icon.js';
import { makeStyles, useTheme } from '../theme.js';
import type { ThemeColors } from '../tokens.js';
import { Icon } from './Icon.js';
import { Text } from './Text.js';
import { statusPaint } from './tones.js';
import type { StatusTone, TonePaint } from './tones.js';

export type BadgeTone = 'neutral' | 'brand' | StatusTone;

export interface BadgeProps {
  /** One or two words. The text says the status: the colour only reinforces it. */
  label: string;
  /** Meaning of the badge. */
  tone?: BadgeTone;
  /** Dot before the text, for a live status. */
  dot?: boolean;
  /** Icon before the text, in place of the dot. */
  icon?: IconName;
  style?: StyleProp<ViewStyle>;
}

/** Colours of a badge. */
export function badgePaint(colors: ThemeColors, tone: BadgeTone): TonePaint {
  if (tone === 'neutral') {
    return { background: colors.surface2, text: colors.fgMuted, border: colors.border, accent: colors.fgMuted };
  }
  if (tone === 'brand') {
    return { background: colors.primarySoft, text: colors.primarySoftFg, border: colors.primaryBorder, accent: colors.primary };
  }
  return statusPaint(colors, tone);
}

const useStyles = makeStyles(({ radius, space }) => ({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: space['1.5'],
    minHeight: 22,
    paddingHorizontal: space[2],
    borderWidth: 1,
    borderRadius: radius.full,
  },
  dot: { width: 6, height: 6, borderRadius: radius.full },
}));

/** Short status next to what it describes. */
export function Badge({ label, tone = 'neutral', dot = false, icon, style }: BadgeProps): ReactNode {
  const styles = useStyles();
  const paint = badgePaint(useTheme().colors, tone);
  return (
    <View style={[styles.badge, { backgroundColor: paint.background, borderColor: paint.border }, style]}>
      {icon !== undefined ? (
        <Icon name={icon} size={12} color={paint.text} />
      ) : dot ? (
        <View aria-hidden style={[styles.dot, { backgroundColor: paint.accent }]} />
      ) : null}
      <Text variant="caption" weight="medium" style={{ color: paint.text }}>
        {label}
      </Text>
    </View>
  );
}
