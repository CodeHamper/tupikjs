import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { TOUCH_TARGET } from '../a11y.js';
import { canDraw } from '../icon.js';
import type { IconName } from '../icon.js';
import { makeStyles, useTheme } from '../theme.js';
import { Icon } from './Icon.js';
import { Text } from './Text.js';

export interface ListItemProps {
  /** Text of the row. */
  title: string;
  /** Second line. */
  description?: string;
  /** Short value at the end of the row, as the current choice of a setting. */
  value?: string;
  /** Icon at the start. */
  icon?: IconName;
  /** Drawing at the start in place of the icon, as an `Avatar`. */
  leading?: ReactNode;
  /** Drawing at the end, as a `Badge`. It takes the place of the arrow of a pressable row. */
  trailing?: ReactNode;
  /** Makes the whole row one button, with an arrow at the end. Do not put another control inside it. */
  onPress?: () => void;
  /** Blocks the press and fades the row. */
  disabled?: boolean;
  /** Accessible name of a pressable row. The default is the title, the description and the value: add what `trailing` says. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

const useStyles = makeStyles(({ colors, space, radius }) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    minHeight: TOUCH_TARGET,
    paddingVertical: space['2.5'],
    paddingHorizontal: space[2],
    borderRadius: radius.md,
  },
  active: { backgroundColor: colors.surface2 },
  disabled: { opacity: 0.5 },
  texts: { flex: 1, gap: space['0.5'] },
  value: { flexShrink: 1, maxWidth: '50%', textAlign: 'right' },
}));

type RowProps = Pick<ListItemProps, 'title' | 'description' | 'value' | 'icon' | 'leading' | 'trailing'>;

/** Internal: the inside of a row, shared with the options of `Select` and the items of `CommandPalette`. */
export function RowContent({ title, description, value, icon, leading, trailing }: RowProps): ReactNode {
  const styles = useStyles();
  const { icons } = useTheme();
  return (
    <>
      {leading ?? (icon === undefined || !canDraw(icons, icon) ? null : <Icon name={icon} tone="muted" />)}
      <View style={styles.texts}>
        <Text variant="small" weight="medium">
          {title}
        </Text>
        {description === undefined ? null : (
          <Text variant="caption" tone="muted">
            {description}
          </Text>
        )}
      </View>
      {value === undefined ? null : (
        <Text variant="small" tone="muted" style={styles.value}>
          {value}
        </Text>
      )}
      {trailing}
    </>
  );
}

/** Internal: the styles of a row in each state. */
export function useRowStyle(): (state: { active: boolean; disabled: boolean }) => StyleProp<ViewStyle> {
  const styles = useStyles();
  return ({ active, disabled }) => [styles.row, active && styles.active, disabled && styles.disabled];
}

/** One row of a list or of a group of settings. */
export function ListItem({
  title,
  description,
  value,
  icon,
  leading,
  trailing,
  onPress,
  disabled = false,
  accessibilityLabel,
  style,
}: ListItemProps): ReactNode {
  const rowStyle = useRowStyle();
  const arrow = onPress === undefined ? undefined : <Icon name="chevron-right" size="sm" tone="subtle" />;
  const content = (
    <RowContent
      title={title}
      leading={leading}
      trailing={trailing ?? arrow}
      {...(description === undefined ? {} : { description })}
      {...(value === undefined ? {} : { value })}
      {...(icon === undefined ? {} : { icon })}
    />
  );
  if (onPress === undefined) return <View style={[rowStyle({ active: false, disabled }), style]}>{content}</View>;
  return (
    <Pressable
      role="button"
      aria-label={accessibilityLabel ?? [title, description, value].filter(Boolean).join(', ')}
      aria-disabled={disabled}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [rowStyle({ active: pressed, disabled }), style]}
    >
      {content}
    </Pressable>
  );
}
