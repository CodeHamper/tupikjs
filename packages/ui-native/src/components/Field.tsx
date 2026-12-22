import { useEffect, useId, useImperativeHandle, useRef, useState } from 'react';
import type { ReactNode, Ref } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';
import type { StyleProp, TextInputProps, ViewStyle } from 'react-native';
import { TOUCH_TARGET, announce, describeField } from '../a11y.js';
import type { TextInputRef } from '../a11y.js';
import { canDraw } from '../icon.js';
import type { IconName } from '../icon.js';
import { makeStyles, useTheme } from '../theme.js';
import { Icon } from './Icon.js';
import { IconButton } from './IconButton.js';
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
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: radius.control,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  input: {
    flex: 1,
    minWidth: 0,
    alignSelf: 'stretch',
    paddingHorizontal: space[3],
    paddingVertical: space['2.5'],
    color: colors.fg,
    // No lineHeight: a single-line TextInput with one draws the text off centre on iOS.
    fontSize: fontSizes.base.fontSize,
    ...(fonts.sans === undefined ? {} : { fontFamily: fonts.sans }),
    // The box draws the focus. The style is needed too: the outline of a browser is `auto`, which ignores the width.
    outlineStyle: 'solid',
    outlineWidth: 0,
  },
  before: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingLeft: space[3], marginRight: -space[1] },
  after: { paddingRight: space[3] },
  // Inside the border of the box, so the button does not make the field taller.
  button: { minHeight: TOUCH_TARGET - 2 },
  multiline: { minHeight: space[24], textAlignVertical: 'top' },
  focused: { borderColor: colors.ring, boxShadow: `0 0 0 1px ${colors.ring}` },
  invalid: { borderColor: colors.danger },
  invalidFocused: { boxShadow: `0 0 0 1px ${colors.danger}` },
  readOnly: { backgroundColor: colors.surface2 },
  disabled: { opacity: 0.6, backgroundColor: colors.surface2 },
}));

/** Label, hint and error around a control. `Input` and `DateField` already have it: use it for a control of your own. */
export function Field({ hideLabel = false, ...rest }: FieldProps): ReactNode {
  return <FieldFrame {...rest} hideLabel={hideLabel} spokenLabel={rest.label} />;
}

interface FieldFrameProps extends FieldProps {
  /** The label as assistive technology says it: `Input` adds the unit. */
  spokenLabel: string;
}

function FieldFrame({ label, hint, error, required, hideLabel, children, style, spokenLabel }: FieldFrameProps): ReactNode {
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
      {children({ a11y: describeField({ label: spokenLabel, hint, error, required }, messages, ids), invalid: Boolean(error) })}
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

export interface InputProps extends Omit<
  TextInputProps,
  'style' | 'editable' | 'readOnly' | 'secureTextEntry' | 'aria-label' | 'accessibilityLabel' | 'ref'
> {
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
  /** Blocks editing and fades the field. */
  disabled?: boolean;
  /** Shows a value the person can select and copy, but not change. */
  readOnly?: boolean;
  /** Icon at the start, for the kind of value: `search`, `mail`, `phone`. */
  icon?: IconName;
  /** Short text before the value, as a currency. Said with the label. */
  prefix?: string;
  /** Short text after the value, as a unit. Said with the label. */
  suffix?: string;
  /** Shows a button that empties the field while it has a value. */
  clearable?: boolean;
  /** Shows a spinner at the end, for a check that runs while the person types. */
  loading?: boolean;
  /** Hides the text, with a button that shows it. */
  secureTextEntry?: boolean;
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
  readOnly = false,
  icon,
  prefix,
  suffix,
  clearable = false,
  loading = false,
  secureTextEntry = false,
  style,
  onFocus,
  onBlur,
  onChangeText,
  value,
  defaultValue,
  multiline = false,
  ref,
  ...rest
}: InputProps): ReactNode {
  const styles = useStyles();
  const { colors, icons, messages, scheme } = useTheme();
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);
  // What was typed in a field with no `value`, to know whether there is something to clear.
  const [typed, setTyped] = useState(defaultValue ?? '');
  const input = useRef<TextInputRef>(null);
  useImperativeHandle(ref, () => input.current as TextInputRef);

  const editable = !disabled && !readOnly;
  const change = (text: string): void => {
    setTyped(text);
    onChangeText?.(text);
  };
  const focus = (): void => input.current?.focus();
  // A press on the icon, the prefix or the suffix goes to the field, as a press on its padding does.
  const adornment = { 'aria-hidden': true, accessible: false, tabIndex: -1, disabled: !editable, onPress: focus } as const;
  const shownIcon = icon !== undefined && canDraw(icons, icon) ? icon : undefined;
  const name = [label, prefix, suffix].filter(Boolean).join(', ');

  return (
    <FieldFrame label={label} hint={hint} error={error} required={required} hideLabel={hideLabel} style={style} spokenLabel={name}>
      {({ a11y, invalid }) => (
        <View
          style={[
            styles.box,
            focused && styles.focused,
            invalid && styles.invalid,
            invalid && focused && styles.invalidFocused,
            readOnly && styles.readOnly,
            disabled && styles.disabled,
          ]}
        >
          {shownIcon === undefined && prefix === undefined ? null : (
            <Pressable {...adornment} style={styles.before}>
              {shownIcon === undefined ? null : <Icon name={shownIcon} tone="muted" />}
              {prefix === undefined ? null : <Text tone="muted">{prefix}</Text>}
            </Pressable>
          )}
          <TextInput
            ref={input}
            placeholderTextColor={colors.fgSubtle}
            selectionColor={colors.primary}
            keyboardAppearance={scheme}
            multiline={multiline}
            {...rest}
            {...(value === undefined ? {} : { value })}
            {...(defaultValue === undefined ? {} : { defaultValue })}
            {...a11y}
            aria-disabled={disabled}
            aria-busy={loading}
            editable={editable}
            secureTextEntry={secureTextEntry && !revealed}
            onChangeText={change}
            onFocus={(event) => {
              setFocused(true);
              onFocus?.(event);
            }}
            onBlur={(event) => {
              setFocused(false);
              onBlur?.(event);
            }}
            style={[styles.input, multiline && styles.multiline]}
          />
          {suffix === undefined ? null : (
            <Pressable {...adornment} style={styles.after}>
              <Text tone="muted">{suffix}</Text>
            </Pressable>
          )}
          {loading ? <ActivityIndicator aria-hidden size="small" color={colors.fgMuted} style={styles.after} /> : null}
          {clearable && editable && (value ?? typed) !== '' ? (
            <IconButton
              label={`${messages.clear}, ${label}`}
              icon="x"
              color={colors.fgMuted}
              style={styles.button}
              onPress={() => {
                input.current?.clear();
                change('');
                focus();
              }}
            />
          ) : null}
          {secureTextEntry && !disabled ? (
            <IconButton
              label={revealed ? messages.hidePassword : messages.showPassword}
              icon={revealed ? 'eye-off' : 'eye'}
              color={colors.fgMuted}
              style={styles.button}
              onPress={() => setRevealed(!revealed)}
            />
          ) : null}
        </View>
      )}
    </FieldFrame>
  );
}
