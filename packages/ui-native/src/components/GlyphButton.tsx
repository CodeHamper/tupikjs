import type { ReactNode } from 'react';
import { Pressable } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { TOUCH_TARGET } from '../a11y.js';
import { makeStyles } from '../theme.js';
import { Text } from './Text.js';

interface GlyphButtonProps {
  label: string;
  glyph: string;
  onPress: () => void;
  color: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

const useStyles = makeStyles(({ radius, fontSizes }) => ({
  target: {
    width: TOUCH_TARGET,
    height: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
  },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.35 },
  glyph: { fontSize: fontSizes['2xl'].fontSize, lineHeight: fontSizes['2xl'].lineHeight },
}));

/** Internal: a 44 dp button drawn with one character (close, previous, next). */
export function GlyphButton({ label, glyph, onPress, color, disabled = false, style }: GlyphButtonProps): ReactNode {
  const styles = useStyles();
  return (
    <Pressable
      role="button"
      aria-label={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.target, pressed && styles.pressed, disabled && styles.disabled, style]}
    >
      <Text aria-hidden allowFontScaling={false} style={[styles.glyph, { color }]}>
        {glyph}
      </Text>
    </Pressable>
  );
}
