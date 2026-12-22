import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { makeStyles } from '../theme.js';
import { Text } from './Text.js';

export interface DividerProps {
  /** Short text in the middle of the line ("or"). */
  label?: string;
  style?: StyleProp<ViewStyle>;
}

const useStyles = makeStyles(({ colors, space }) => ({
  divider: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  line: { flex: 1, height: 1, backgroundColor: colors.border },
}));

/** Line between two groups. */
export function Divider({ label, style }: DividerProps): ReactNode {
  const styles = useStyles();
  if (label === undefined) return <View aria-hidden style={[styles.divider, style]}><View style={styles.line} /></View>;
  return (
    <View style={[styles.divider, style]}>
      <View aria-hidden style={styles.line} />
      <Text variant="caption" tone="subtle">
        {label}
      </Text>
      <View aria-hidden style={styles.line} />
    </View>
  );
}
