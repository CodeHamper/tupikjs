import type { ReactNode, Ref } from 'react';
import { ActivityIndicator, Animated, Pressable, View } from 'react-native';
import type { GestureResponderEvent, StyleProp, ViewStyle } from 'react-native';
import { TOUCH_TARGET } from '../a11y.js';
import type { ViewRef } from '../a11y.js';
import { usePressScale } from '../animation.js';
import type { IconName } from '../icon.js';
import { makeStyles, useTheme } from '../theme.js';
import type { ThemeColors } from '../tokens.js';
import { Icon } from './Icon.js';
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
  /**
   * Icon before the label, hidden from assistive technology: a name of the set, or a function that draws another one with
   * the colour of the label and a size in dp.
   */
  icon?: ButtonIcon;
  /** Icon after the label: a direction (`arrow-right`) or something that opens (`chevron-down`). */
  iconRight?: ButtonIcon;
  /** Shows only the icon. `label` stays as the accessible name. */
  iconOnly?: boolean;
  /** What happens after the press, when the label does not say it. */
  accessibilityHint?: string;
  /** Style of the touch area: margins, `flex`, `alignSelf`. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
  ref?: Ref<ViewRef>;
}

/** Name of an icon, or a function that draws one of the app. */
export type ButtonIcon = IconName | ((props: { color: string; size: number }) => ReactNode);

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
  iconRight,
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
  const { handlers, style: scale } = usePressScale();
  const draw = (drawing: ButtonIcon | undefined): ReactNode => {
    if (drawing === undefined) return null;
    const side = size === 'lg' ? 20 : 18;
    return (
      <View aria-hidden style={loading && styles.hidden}>
        {typeof drawing === 'string' ? <Icon name={drawing} size={side} color={paint.text} /> : drawing({ color: paint.text, size: side })}
      </View>
    );
  };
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
      {...handlers}
      style={[styles.target, style]}
      {...(testID === undefined ? {} : { testID })}
    >
      {({ pressed }) => (
        <Animated.View
          style={[
            styles.box,
            styles[size],
            iconOnly && styles.iconOnly,
            { backgroundColor: pressed ? paint.pressed : paint.fill, borderColor: paint.border },
            disabled && styles.disabled,
            scale,
          ]}
        >
          {draw(icon)}
          {iconOnly ? null : (
            <Text
              variant={size === 'lg' ? 'body' : 'small'}
              weight="semibold"
              style={[{ color: paint.text, textAlign: 'center', flexShrink: 1 }, loading && styles.hidden]}
            >
              {label}
            </Text>
          )}
          {iconOnly ? null : draw(iconRight)}
          {loading ? <ActivityIndicator aria-hidden size="small" color={paint.text} style={styles.spinner} /> : null}
        </Animated.View>
      )}
    </Pressable>
  );
}
