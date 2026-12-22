import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ActivityIndicator, Animated, View } from 'react-native';
import type { DimensionValue, StyleProp, ViewStyle } from 'react-native';
import { announce } from '../a11y.js';
import { nativeDriver } from '../animation.js';
import { makeStyles, useTheme } from '../theme.js';
import type { RadiusName } from '../tokens.js';
import { Text } from './Text.js';

export interface LoadingProps {
  /** What is loading, written next to the spinner ("Loading invoices…"). */
  label: string;
  /** Spinner and text in one line, for a part of the screen. */
  inline?: boolean;
  style?: StyleProp<ViewStyle>;
}

const useStyles = makeStyles(({ colors, space }) => ({
  block: { alignItems: 'center', justifyContent: 'center', gap: space[3], padding: space[8] },
  inline: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  skeletons: { gap: space['2.5'] },
  skeleton: { backgroundColor: colors.surface3 },
}));

/** Wait with no known shape and no known length. */
export function Loading({ label, inline = false, style }: LoadingProps): ReactNode {
  const styles = useStyles();
  const { colors } = useTheme();
  useEffect(() => announce(label), [label]);
  return (
    <View role="status" aria-live="polite" aria-busy style={[inline ? styles.inline : styles.block, style]}>
      <ActivityIndicator aria-hidden color={colors.primary} size={inline ? 'small' : 'large'} />
      <Text variant="small" tone="muted">
        {label}
      </Text>
    </View>
  );
}

export interface SkeletonProps {
  /** Width, in dp or percent. */
  width?: DimensionValue;
  /** Height of each line, in dp. */
  height?: number;
  /** Number of lines. The last of several is shorter, like a paragraph. */
  lines?: number;
  /** Corner radius of each line. */
  radius?: RadiusName;
  style?: StyleProp<ViewStyle>;
}

/** Place of content whose shape is known. Hidden from assistive technology: pair it with a `Loading` or a busy region. */
export function Skeleton({ width = '100%', height = 16, lines = 1, radius: corner = 'sm', style }: SkeletonProps): ReactNode {
  const styles = useStyles();
  const { motion, radius } = useTheme();
  const { reduced } = motion;
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (reduced) {
      opacity.setValue(1);
      return undefined;
    }
    // A loop that counts as an interaction would hold `InteractionManager.runAfterInteractions` for as long as it runs.
    const step = { duration: 800, useNativeDriver: nativeDriver(), isInteraction: false };
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.5, ...step }),
        Animated.timing(opacity, { toValue: 1, ...step }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [reduced, opacity]);

  return (
    <Animated.View aria-hidden style={[styles.skeletons, { opacity }, style]}>
      {Array.from({ length: lines }, (_, index) => (
        <View
          key={index}
          style={[
            styles.skeleton,
            { width: lines > 1 && index === lines - 1 ? '60%' : width, height, borderRadius: radius[corner] },
          ]}
        />
      ))}
    </Animated.View>
  );
}
