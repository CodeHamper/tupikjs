import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { makeStyles, useTheme } from '../theme.js';
import { Icon } from './Icon.js';
import { STATUS_ICON } from './tones.js';
import type { StatusTone } from './tones.js';

const useStyles = makeStyles(({ radius }) => ({
  ring: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderRadius: radius.full },
}));

/** Internal: the icon of a status. Without a renderer, its mark goes inside a ring. */
export function StatusIcon({ tone, color, style }: { tone: StatusTone; color: string; style?: StyleProp<ViewStyle> }): ReactNode {
  const styles = useStyles();
  if (useTheme().icons !== undefined) return <Icon name={STATUS_ICON[tone]} color={color} style={style} />;
  return (
    <View aria-hidden style={[styles.ring, { borderColor: color }, style]}>
      <Icon name={STATUS_ICON[tone]} size={12} color={color} />
    </View>
  );
}
