import type { ReactNode, Ref } from 'react';
import { Pressable } from 'react-native';
import { TOUCH_TARGET, webOnly } from '../a11y.js';
import type { ViewRef } from '../a11y.js';
import { canDraw } from '../icon.js';
import type { IconName } from '../icon.js';
import { makeStyles, useTheme } from '../theme.js';
import { Icon } from './Icon.js';
import { Text } from './Text.js';

interface FieldButtonProps {
  ref: Ref<ViewRef>;
  /** What `Field` gives the control. */
  a11y: object;
  label: string;
  /** The value, or the placeholder. */
  text: string;
  empty: boolean;
  invalid: boolean;
  disabled: boolean;
  open: boolean;
  icon: IconName;
  onPress: () => void;
}

const useStyles = makeStyles(({ colors, space, radius }) => ({
  control: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    minHeight: TOUCH_TARGET,
    paddingHorizontal: space[3],
    paddingVertical: space[2],
    borderWidth: 1,
    borderRadius: radius.control,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  invalid: { borderColor: colors.danger },
  pressed: { backgroundColor: colors.surface2 },
  disabled: { opacity: 0.6, backgroundColor: colors.surface2 },
  value: { flex: 1 },
}));

/** Internal: the control of a field whose value is chosen in a sheet (`DateField`, `Select`). */
export function FieldButton({ ref, a11y, label, text, empty, invalid, disabled, open, icon, onPress }: FieldButtonProps): ReactNode {
  const styles = useStyles();
  const { icons } = useTheme();
  return (
    <Pressable
      ref={ref}
      role="button"
      {...a11y}
      // A web button has no value: there it goes into the name.
      {...webOnly({ 'aria-label': `${label}: ${text}`, 'aria-haspopup': 'dialog', 'aria-expanded': open })}
      aria-valuetext={text}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.control,
        invalid && styles.invalid,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text tone={empty ? 'subtle' : 'default'} style={styles.value}>
        {text}
      </Text>
      <Icon name={canDraw(icons, icon) ? icon : 'chevron-down'} tone="muted" />
    </Pressable>
  );
}
