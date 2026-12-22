import { useEffect, useId } from 'react';
import type { ReactNode } from 'react';
import { Animated, I18nManager, Pressable, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { TOUCH_TARGET, announce, describeField, pressOnSpace } from '../a11y.js';
import { useAnimatedNumber } from '../animation.js';
import { makeStyles, useTheme } from '../theme.js';
import { Icon } from './Icon.js';
import { Text } from './Text.js';

interface ChoiceBase {
  /** What is on when it is marked. A press on it counts as a press on the control. */
  label: string;
  /** Help under the label. */
  description?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export interface CheckboxProps extends ChoiceBase {
  /** Whether it is marked. `'mixed'` is for a box over a list where only some are. */
  checked: boolean | 'mixed';
  /** Called with the new state. A `'mixed'` box becomes marked. */
  onChange: (checked: boolean) => void;
  /** What is wrong and how to fix it. Its presence is the invalid state. */
  error?: string | undefined;
  /** Marks the box as required, as the acceptance of the terms. */
  required?: boolean | undefined;
}

export interface SwitchProps extends ChoiceBase {
  /** Whether it is on. */
  value: boolean;
  /** Called with the new state. */
  onChange: (value: boolean) => void;
}

const TRACK = 48;
const THUMB = 22;
/** Space between the thumb and the edge of the track, with the border. */
const GAP = 3;

const useStyles = makeStyles(({ colors, space, radius }) => ({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3], minHeight: TOUCH_TARGET, paddingVertical: space['2.5'] },
  texts: { flex: 1, gap: space['0.5'] },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.5 },
  box: {
    width: 22,
    height: 22,
    marginTop: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderRadius: radius.sm,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  fill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  checked: { borderColor: colors.primary },
  invalid: { borderColor: colors.danger },
  error: { marginLeft: 22 + space[3] },
  track: {
    width: TRACK,
    height: THUMB + 2 * GAP,
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: colors.borderStrong,
    overflow: 'hidden',
  },
  thumb: {
    position: 'absolute',
    start: GAP,
    width: THUMB,
    height: THUMB,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
  },
  thumbOn: { backgroundColor: colors.onPrimary },
}));

function Texts({ label, description, required, ids }: { label: string; description?: string | undefined; required?: boolean | undefined; ids: { hint: string } }): ReactNode {
  const styles = useStyles();
  const { messages } = useTheme();
  return (
    <View style={styles.texts}>
      <Text>
        {label}
        {required ? <Text tone="subtle">{` (${messages.required})`}</Text> : null}
      </Text>
      {description === undefined ? null : (
        <Text id={ids.hint} variant="small" tone="muted">
          {description}
        </Text>
      )}
    </View>
  );
}

/** One thing to accept or to include, sent with the rest of a form. */
export function Checkbox({ label, description, checked, onChange, error, required, disabled = false, style }: CheckboxProps): ReactNode {
  const styles = useStyles();
  const { colors, messages } = useTheme();
  const id = useId();
  const ids = { hint: `${id}-hint`, error: `${id}-error` };
  const marked = checked !== false;
  const fill = useAnimatedNumber(marked ? 1 : 0);
  const press = (): void => {
    if (!disabled) onChange(checked !== true);
  };

  useEffect(() => {
    if (error) announce(`${label}: ${error}`);
  }, [label, error]);

  return (
    <View style={style}>
      <Pressable
        role="checkbox"
        {...describeField({ label, hint: description, error, required }, messages, ids)}
        aria-checked={checked}
        aria-disabled={disabled}
        disabled={disabled}
        onPress={press}
        {...pressOnSpace(press)}
        style={({ pressed }) => [styles.row, pressed && styles.pressed, disabled && styles.disabled]}
      >
        <View aria-hidden style={[styles.box, marked && styles.checked, error ? styles.invalid : null]}>
          <Animated.View style={[styles.fill, { opacity: fill }]}>
            <Icon name={checked === 'mixed' ? 'minus' : 'check'} size={12} color={colors.onPrimary} />
          </Animated.View>
        </View>
        <Texts label={label} description={description} required={required} ids={ids} />
      </Pressable>
      {/* Mounted before the error, so its text is announced when it changes. */}
      <View aria-live="polite">
        {error ? (
          <Text id={ids.error} variant="small" tone="danger" style={styles.error}>
            {error}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** One setting that takes effect at once. The whole row is the switch. */
export function Switch({ label, description, value, onChange, disabled = false, style }: SwitchProps): ReactNode {
  const styles = useStyles();
  const { colors, messages } = useTheme();
  const ids = { hint: `${useId()}-hint`, error: '' };
  const position = useAnimatedNumber(value ? 1 : 0);
  const distance = (TRACK - THUMB - 2 * GAP) * (I18nManager.isRTL ? -1 : 1);
  const press = (): void => {
    if (!disabled) onChange(!value);
  };
  return (
    <Pressable
      role="switch"
      {...describeField({ label, hint: description }, messages, ids)}
      aria-checked={value}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={press}
      {...pressOnSpace(press)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed, disabled && styles.disabled, style]}
    >
      <Texts label={label} description={description} ids={ids} />
      <View aria-hidden style={styles.track}>
        <Animated.View style={[styles.fill, { opacity: position, backgroundColor: colors.primary }]} />
        <Animated.View
          style={[
            styles.thumb,
            value && styles.thumbOn,
            { transform: [{ translateX: position.interpolate({ inputRange: [0, 1], outputRange: [0, distance] }) }] },
          ]}
        />
      </View>
    </Pressable>
  );
}
