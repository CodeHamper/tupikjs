import type { ReactNode } from 'react';
import { Pressable } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { TOUCH_TARGET } from '../a11y.js';
import { canDraw } from '../icon.js';
import type { IconName } from '../icon.js';
import { makeStyles, useTheme } from '../theme.js';
import { Icon } from './Icon.js';
import { Text } from './Text.js';

interface IconButtonProps {
  label: string;
  icon: IconName;
  onPress: () => void;
  color: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

const useStyles = makeStyles(({ radius, space }) => ({
  target: {
    minWidth: TOUCH_TARGET,
    minHeight: TOUCH_TARGET,
    paddingHorizontal: space[1],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
  },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.35 },
}));

/** Internal: a 44 dp button with one icon (close, clear, previous, next). Without a way to draw it, the label is written. */
export function IconButton({ label, icon, onPress, color, disabled = false, style }: IconButtonProps): ReactNode {
  const styles = useStyles();
  const { icons } = useTheme();
  return (
    <Pressable
      role="button"
      aria-label={label}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.target, pressed && styles.pressed, disabled && styles.disabled, style]}
    >
      {canDraw(icons, icon) ? (
        <Icon name={icon} color={color} />
      ) : (
        <Text variant="caption" weight="medium" style={{ color }}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}
