import { useEffect, useId, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { TextInput, View } from 'react-native';
import type { StyleProp, TextInputProps, ViewStyle } from 'react-native';
import { TOUCH_TARGET, announce, describeField } from '../a11y.js';
import type { TextInputRef } from '../a11y.js';
import { makeStyles, useTheme } from '../theme.js';
import { Text } from './Text.js';

export interface FieldProps {
  /** Name of the field, written above the control. */
  label: string;
  /** Help that stays on screen while the person types. */
  hint?: string | undefined;
  /** What is wrong and how to fix it. Its presence is the invalid state. */
  error?: string | undefined;
  /** Marks the field as required. */
  required?: boolean | undefined;
  /** Hides the written label, which stays as the accessible name. Only where the screen already says it. */
  hideLabel?: boolean;
  /** Draws the control. Spread `a11y` on the native component that takes the focus. */
  children: (control: { a11y: object; invalid: boolean }) => ReactNode;
  /** Style of the whole field. */
  style?: StyleProp<ViewStyle>;
}

const useStyles = makeStyles(({ colors, space, radius, fontSizes, fonts }) => ({
  field: { gap: space['1.5'] },
  input: {
    minHeight: TOUCH_TARGET,
    paddingHorizontal: space[3],
    paddingVertical: space['2.5'],
    borderWidth: 1,
    borderRadius: radius.control,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
    color: colors.fg,
    // No lineHeight: a single-line TextInput with one draws the text off centre on iOS.
    fontSize: fontSizes.base.fontSize,
    ...(fonts.sans === undefined ? {} : { fontFamily: fonts.sans }),
  },
  multiline: { minHeight: space[24], textAlignVertical: 'top' },
  focused: { borderColor: colors.ring, boxShadow: `0 0 0 1px ${colors.ring}` },
  invalid: { borderColor: colors.danger },
  invalidFocused: { boxShadow: `0 0 0 1px ${colors.danger}` },
  disabled: { opacity: 0.6, backgroundColor: colors.surface2 },
}));

/** Label, hint and error around a control. `Input` and `DateField` already have it: use it for a control of your own. */
export function Field({ label, hint, error, required, hideLabel = false, children, style }: FieldProps): ReactNode {
  const styles = useStyles();
  const { messages } = useTheme();
  const id = useId();
  const ids = { hint: `${id}-hint`, error: `${id}-error` };

  useEffect(() => {
    if (error) announce(`${label}: ${error}`);
  }, [label, error]);

  return (
    <View style={[styles.field, style]}>
      {hideLabel ? null : (
        <Text variant="small" weight="medium">
          {label}
          {required ? (
            <Text variant="small" tone="subtle">{` (${messages.required})`}</Text>
          ) : null}
        </Text>
      )}
      {children({ a11y: describeField({ label, hint, error, required }, messages, ids), invalid: Boolean(error) })}
      {/* The live region is mounted before the error, so its text is announced when it changes. */}
      <View aria-live="polite">
        {error ? (
          <Text id={ids.error} variant="small" tone="danger">
            {error}
          </Text>
        ) : null}
      </View>
      {hint ? (
        <Text id={ids.hint} variant="small" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export interface InputProps extends Omit<TextInputProps, 'style' | 'editable' | 'aria-label' | 'accessibilityLabel' | 'ref'> {
  /** Name of the field, written above the control. A placeholder is not a label. */
  label: string;
  /** Help that stays on screen while the person types. */
  hint?: string | undefined;
  /** What is wrong and how to fix it. Its presence is the invalid state. */
  error?: string | undefined;
  /** Marks the field as required. */
  required?: boolean | undefined;
  /** Hides the written label, which stays as the accessible name. */
  hideLabel?: boolean;
  /** Blocks editing. */
  disabled?: boolean;
  /** Style of the whole field, label included. */
  style?: StyleProp<ViewStyle>;
  ref?: Ref<TextInputRef>;
}

/** Text field with its label, hint and error. Takes every prop of the native `TextInput`. */
export function Input({
  label,
  hint,
  error,
  required,
  hideLabel = false,
  disabled = false,
  style,
  onFocus,
  onBlur,
  multiline = false,
  ...rest
}: InputProps): ReactNode {
  const styles = useStyles();
  const { colors, scheme } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <Field label={label} hint={hint} error={error} required={required} hideLabel={hideLabel} style={style}>
      {({ a11y, invalid }) => (
        <TextInput
          placeholderTextColor={colors.fgSubtle}
          selectionColor={colors.primary}
          keyboardAppearance={scheme}
          multiline={multiline}
          {...rest}
          {...a11y}
          aria-disabled={disabled}
          editable={!disabled}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[
            styles.input,
            multiline && styles.multiline,
            focused && styles.focused,
            invalid && styles.invalid,
            invalid && focused && styles.invalidFocused,
            disabled && styles.disabled,
          ]}
        />
      )}
    </Field>
  );
}
