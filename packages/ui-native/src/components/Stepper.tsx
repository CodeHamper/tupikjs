import type { ReactNode } from 'react';
import { Platform, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { TOUCH_TARGET, announce } from '../a11y.js';
import { makeStyles, useTheme } from '../theme.js';
import { Field } from './Field.js';
import { IconButton } from './IconButton.js';
import { Text } from './Text.js';

export interface StepperProps {
  /** Name of the field, written above the control. */
  label: string;
  /** Current number. */
  value: number;
  /** Called with the new number, inside the limits. */
  onChange: (value: number) => void;
  /** Smallest number. */
  min?: number;
  /** Largest number. */
  max?: number;
  /** How much each press adds or takes. */
  step?: number;
  /** Writes the number, with its unit. The default is the format of the theme's locale. */
  format?: (value: number) => string;
  /** Help that stays on screen. */
  hint?: string | undefined;
  /** What is wrong and how to fix it. Its presence is the invalid state. */
  error?: string | undefined;
  /** Blocks the field. */
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

const useStyles = makeStyles(({ colors, space, radius }) => ({
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: radius.control,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  invalid: { borderColor: colors.danger },
  disabled: { opacity: 0.6, backgroundColor: colors.surface2 },
  value: { minWidth: space[12], paddingHorizontal: space[2], textAlign: 'center', fontVariant: ['tabular-nums'] },
  button: { minHeight: TOUCH_TARGET, minWidth: space[12] },
}));

/** Digits after the point of a number: 0.1 + 0.2 has to give 0.3. */
const decimals = (value: number): number => (String(value).split('.')[1] ?? '').length;

/** A small number, changed one step at a time. */
export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max = Number.POSITIVE_INFINITY,
  step = 1,
  format,
  hint,
  error,
  disabled = false,
  style,
}: StepperProps): ReactNode {
  const styles = useStyles();
  const { colors, locale, messages } = useTheme();
  const text = format === undefined ? value.toLocaleString(locale) : format(value);
  const move = (direction: 1 | -1): void => {
    const digits = Math.max(decimals(step), decimals(value));
    const next = Math.min(max, Math.max(min, Number((value + direction * step).toFixed(digits))));
    if (disabled || next === value) return;
    onChange(next);
    announce(format === undefined ? next.toLocaleString(locale) : format(next));
  };
  return (
    <Field label={label} hint={hint} error={error} style={style}>
      {({ a11y, invalid }) => (
        <View
          // Native: one adjustable control, as a slider, moved with a swipe up or down. Web: a group with two buttons.
          {...(Platform.OS === 'web'
            ? { role: 'group' as const, 'aria-label': label }
            : {
                ...a11y,
                accessible: true,
                accessibilityRole: 'adjustable' as const,
                accessibilityActions: [
                  { name: 'increment', label: messages.increase },
                  { name: 'decrement', label: messages.decrease },
                ],
                onAccessibilityAction: ({ nativeEvent }: { nativeEvent: { actionName: string } }) =>
                  move(nativeEvent.actionName === 'increment' ? 1 : -1),
                'aria-valuetext': text,
                'aria-disabled': disabled,
              })}
          style={[styles.stepper, invalid && styles.invalid, disabled && styles.disabled]}
        >
          <IconButton
            label={`${messages.decrease}, ${label}`}
            icon="minus"
            color={colors.fg}
            disabled={disabled || value <= min}
            style={styles.button}
            onPress={() => move(-1)}
          />
          <Text aria-live="polite" weight="semibold" style={styles.value}>
            {text}
          </Text>
          <IconButton
            label={`${messages.increase}, ${label}`}
            icon="plus"
            color={colors.fg}
            disabled={disabled || value >= max}
            style={styles.button}
            onPress={() => move(1)}
          />
        </View>
      )}
    </Field>
  );
}
