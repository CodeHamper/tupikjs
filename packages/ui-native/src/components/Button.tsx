import type { ReactNode, Ref } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import type { GestureResponderEvent, StyleProp, ViewStyle } from 'react-native';
import { TOUCH_TARGET } from '../a11y.js';
import type { ViewRef } from '../a11y.js';
import { makeStyles, useTheme } from '../theme.js';
import type { ThemeColors } from '../tokens.js';
import { Text } from './Text.js';

export type ButtonVariant = 'outline' | 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  /** Text of the button and its accessible name. */
  label: string;
  /** Called on press. Not called while `disabled` or `loading`. */
  onPress?: (event: GestureResponderEvent) => void;
  /** Weight of the action. One `primary` per area; `danger` only for what cannot be undone. */
  variant?: ButtonVariant;
  /** Height of the drawing. The touch target is at least 44 dp in every size. */
  size?: ButtonSize;
  /** Shows a spinner over the label, blocks the press and tells assistive technology the button is busy. */
  loading?: boolean;
  /** Blocks the press and fades the button. */
  disabled?: boolean;
  /** Drawing before the label, hidden from assistive technology. Gets the colour of the label and a size in dp. */
  icon?: (props: { color: string; size: number }) => ReactNode;
  /** Shows only the icon. `label` stays as the accessible name. */
  iconOnly?: boolean;
  /** What happens after the press, when the label does not say it. */
  accessibilityHint?: string;
  /** Style of the touch area: margins, `flex`, `alignSelf`. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
  ref?: Ref<ViewRef>;
}

interface Paint {
  fill: string;
  pressed: string;
  text: string;
  border: string;
}

/** The same recipes as button.css, with the hover fill used as the pressed one. */
export function buttonPaint(colors: ThemeColors, variant: ButtonVariant): Paint {
  const none = 'transparent';
  switch (variant) {
    case 'primary':
      return { fill: colors.primary, pressed: colors.primaryHover, text: colors.onPrimary, border: none };
    case 'secondary':
      return { fill: colors.surface2, pressed: colors.surface3, text: colors.fg, border: none };
    case 'ghost':
      return { fill: none, pressed: colors.surface2, text: colors.fgMuted, border: none };
    case 'danger':
      return { fill: colors.danger, pressed: colors.dangerHover, text: colors.onDanger, border: none };
    case 'outline':
      return { fill: colors.surface, pressed: colors.surface2, text: colors.fg, border: colors.borderStrong };
  }
}

const useStyles = makeStyles(({ radius, space }) => ({
  target: { minHeight: TOUCH_TARGET, minWidth: TOUCH_TARGET, justifyContent: 'center' },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    borderWidth: 1,
    borderRadius: radius.control,
  },
  sm: { minHeight: 36, paddingHorizontal: space[3] },
  md: { minHeight: TOUCH_TARGET, paddingHorizontal: space[4] },
  lg: { minHeight: 52, paddingHorizontal: space[6] },
  iconOnly: { paddingHorizontal: 0, aspectRatio: 1, alignSelf: 'center' },
  disabled: { opacity: 0.5 },
  hidden: { opacity: 0 },
  spinner: { position: 'absolute' },
}));

/** Action the person can take. */
export function Button({
  label,
  onPress,
  variant = 'outline',
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  iconOnly = false,
  accessibilityHint,
  style,
  testID,
  ref,
}: ButtonProps): ReactNode {
  const styles = useStyles();
  const { colors } = useTheme();
  const paint = buttonPaint(colors, variant);
  const blocked = disabled || loading;
  return (
    <Pressable
      ref={ref}
      role="button"
      aria-label={label}
      aria-disabled={blocked}
      aria-busy={loading}
      {...(accessibilityHint === undefined ? {} : { accessibilityHint })}
      disabled={blocked}
      {...(onPress === undefined ? {} : { onPress })}
      style={[styles.target, style]}
      {...(testID === undefined ? {} : { testID })}
    >
      {({ pressed }) => (
        <View
          style={[
            styles.box,
            styles[size],
            iconOnly && styles.iconOnly,
            { backgroundColor: pressed ? paint.pressed : paint.fill, borderColor: paint.border },
            disabled && styles.disabled,
          ]}
        >
          {icon === undefined ? null : (
            <View aria-hidden style={loading && styles.hidden}>
              {icon({ color: paint.text, size: size === 'lg' ? 20 : 18 })}
            </View>
          )}
          {iconOnly ? null : (
            <Text
              variant={size === 'lg' ? 'body' : 'small'}
              weight="semibold"
              style={[{ color: paint.text, textAlign: 'center', flexShrink: 1 }, loading && styles.hidden]}
            >
              {label}
            </Text>
          )}
          {loading ? <ActivityIndicator aria-hidden size="small" color={paint.text} style={styles.spinner} /> : null}
        </View>
      )}
    </Pressable>
  );
}
