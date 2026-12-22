import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { TOUCH_TARGET } from '../a11y.js';
import { makeStyles } from '../theme.js';
import { Text } from './Text.js';

export interface TabItem<V extends string = string> {
  /** Identifies the tab. */
  value: V;
  /** Text of the tab. */
  label: string;
  disabled?: boolean;
}

export interface TabsProps<V extends string = string> {
  /** Accessible name of the group: what the tabs choose. */
  label: string;
  /** The tabs, in order. */
  items: readonly TabItem<V>[];
  /** Value of the selected tab. */
  value: V;
  /** Called with the value of the pressed tab. Not called for the selected one. */
  onChange: (value: V) => void;
  /** `underline` for the sections of a screen; `segmented` for two to four short options. */
  variant?: 'underline' | 'segmented';
  /** Content of the selected tab. */
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

const useStyles = makeStyles(({ colors, space, radius, shadows }) => ({
  underline: { flexGrow: 0, borderBottomWidth: 1, borderColor: colors.border },
  row: { flexDirection: 'row', gap: space[5] },
  underlineTab: {
    minHeight: TOUCH_TARGET,
    minWidth: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 2,
    borderColor: 'transparent',
  },
  underlineSelected: { borderColor: colors.primary },
  segmented: {
    flexDirection: 'row',
    gap: space[1],
    padding: space['0.5'],
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
  },
  segment: {
    flex: 1,
    minHeight: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space[2],
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: radius.md,
  },
  segmentSelected: { backgroundColor: colors.surface, borderColor: colors.borderStrong, boxShadow: shadows.xs },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
  panel: { paddingTop: space[4] },
}));

/** Chooses one view among a few that share the same place. */
export function Tabs<V extends string>({
  label,
  items,
  value,
  onChange,
  variant = 'underline',
  children,
  style,
}: TabsProps<V>): ReactNode {
  const styles = useStyles();
  const segmented = variant === 'segmented';
  const tabs = items.map((item) => {
    const selected = item.value === value;
    const disabled = item.disabled ?? false;
    return (
      <Pressable
        key={item.value}
        role="tab"
        aria-label={item.label}
        aria-selected={selected}
        aria-disabled={disabled}
        disabled={disabled}
        onPress={() => {
          if (!selected) onChange(item.value);
        }}
        style={({ pressed }) => [
          segmented ? styles.segment : styles.underlineTab,
          selected && (segmented ? styles.segmentSelected : styles.underlineSelected),
          disabled && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        <Text variant="small" weight={selected ? 'semibold' : 'medium'} tone={selected ? 'default' : 'muted'} numberOfLines={1}>
          {item.label}
        </Text>
      </Pressable>
    );
  });
  const current = items.find((item) => item.value === value);
  return (
    <View style={style}>
      {segmented ? (
        <View role="tablist" aria-label={label} style={styles.segmented}>
          {tabs}
        </View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.underline}>
          <View role="tablist" aria-label={label} style={styles.row}>
            {tabs}
          </View>
        </ScrollView>
      )}
      {children === undefined ? null : (
        <View role="tabpanel" {...(current === undefined ? {} : { 'aria-label': current.label })} style={styles.panel}>
          {children}
        </View>
      )}
    </View>
  );
}
