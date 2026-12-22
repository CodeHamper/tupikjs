import type { ReactNode } from 'react';
import { Animated, I18nManager, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { useAnimatedNumber } from '../animation.js';
import { makeStyles } from '../theme.js';
import { Text } from './Text.js';

export interface ProgressBarProps {
  /** What is advancing, written above the bar. */
  label: string;
  /** How much is done. A number out of the limits is moved to the nearest one. */
  value: number;
  /** The value of a full bar. */
  max?: number;
  /** Text of the value, written at the end of the label. The default is the percentage. */
  valueText?: string;
  /** Hides the label and the value, which stay for assistive technology. */
  hideLabel?: boolean;
  style?: StyleProp<ViewStyle>;
}

const useStyles = makeStyles(({ colors, space, radius }) => ({
  progress: { gap: space['1.5'] },
  header: { flexDirection: 'row', justifyContent: 'space-between', gap: space[3] },
  label: { flexShrink: 1 },
  track: { height: 8, borderRadius: radius.full, backgroundColor: colors.surface3, overflow: 'hidden' },
  fill: { height: '100%', width: '100%', borderRadius: radius.full, backgroundColor: colors.primary },
}));

/** Advance of something with a known length. */
export function ProgressBar({ label, value, max = 100, valueText, hideLabel = false, style }: ProgressBarProps): ReactNode {
  const styles = useStyles();
  const part = max > 0 && !Number.isNaN(value) ? Math.min(1, Math.max(0, value / max)) : 0;
  const percent = Math.round(part * 100);
  const text = valueText ?? `${percent}%`;
  const scaleX = useAnimatedNumber(part);
  return (
    <View
      accessible
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={percent}
      aria-valuetext={text}
      style={[styles.progress, style]}
    >
      {hideLabel ? null : (
        <View style={styles.header}>
          <Text variant="small" weight="medium" style={styles.label}>
            {label}
          </Text>
          <Text variant="small" tone="muted">
            {text}
          </Text>
        </View>
      )}
      <View style={styles.track}>
        <Animated.View style={[styles.fill, { transformOrigin: I18nManager.isRTL ? 'right' : 'left', transform: [{ scaleX }] }]} />
      </View>
    </View>
  );
}
