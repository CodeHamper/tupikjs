import { useEffect, useRef, useState } from 'react';
import type { ComponentRef, ReactNode } from 'react';
import { Animated, Pressable, ScrollView, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { TOUCH_TARGET, pressOnSpace } from '../a11y.js';
import { useAnimatedNumber } from '../animation.js';
import { canDraw } from '../icon.js';
import type { IconName } from '../icon.js';
import { makeStyles, useTheme } from '../theme.js';
import { Icon } from './Icon.js';
import { Text } from './Text.js';

export interface TabItem<V extends string = string> {
  /** Identifies the tab. */
  value: V;
  /** Text of the tab. */
  label: string;
  /** Icon before the text. */
  icon?: IconName;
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
    paddingHorizontal: space[2],
    borderWidth: 1,
    borderColor: 'transparent',
    borderRadius: radius.md,
  },
  segmentSelected: { backgroundColor: colors.surface, borderColor: colors.borderStrong, boxShadow: shadows.xs },
  tab: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space['1.5'] },
  text: { flexShrink: 1 },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
  panel: { paddingTop: space[4] },
  // The measures of a layout count from the left in every language, so the layer that uses them does too.
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, direction: 'ltr', pointerEvents: 'none' },
  marker: { position: 'absolute', left: 0 },
  markerLine: { backgroundColor: colors.primary },
  markerSegment: { borderWidth: 1, borderRadius: radius.md },
}));

interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Height of the line under the selected tab. */
const LINE = 2;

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
  const { icons, motion, space } = useTheme();
  const segmented = variant === 'segmented';
  const [frames, setFrames] = useState<Readonly<Record<string, Frame>>>({});
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  // Until the tabs are measured, the selected one draws its own mark.
  const frame = frames[value];
  const { reduced } = motion;
  const peek = space[10];

  useEffect(() => {
    // The next tab stays in sight, so it is clear that there is more to the side.
    if (frame !== undefined) scroller.current?.scrollTo({ x: Math.max(0, frame.x - peek), animated: !reduced });
  }, [frame, reduced, peek]);

  const tabs = items.map((item) => {
    const selected = item.value === value;
    const disabled = item.disabled ?? false;
    const press = (): void => {
      if (!selected && !disabled) onChange(item.value);
    };
    return (
      <Pressable
        key={item.value}
        role="tab"
        aria-label={item.label}
        aria-selected={selected}
        aria-disabled={disabled}
        disabled={disabled}
        onPress={press}
        {...pressOnSpace(press)}
        onLayout={({ nativeEvent }) => {
          const { x, y, width, height } = nativeEvent.layout;
          setFrames((current) => ({ ...current, [item.value]: { x, y, width, height } }));
        }}
        style={({ pressed }) => [
          styles.tab,
          segmented ? styles.segment : styles.underlineTab,
          selected && frame === undefined && (segmented ? styles.segmentSelected : styles.underlineSelected),
          disabled && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        {item.icon === undefined || !canDraw(icons, item.icon) ? null : (
          <Icon name={item.icon} size="sm" tone={selected ? 'default' : 'muted'} />
        )}
        <Text
          variant="small"
          weight={selected ? 'semibold' : 'medium'}
          tone={selected ? 'default' : 'muted'}
          numberOfLines={1}
          style={styles.text}
        >
          {item.label}
        </Text>
      </Pressable>
    );
  });
  const marker = frame === undefined ? null : <Marker frame={frame} segmented={segmented} />;
  const current = items.find((item) => item.value === value);
  return (
    <View style={style}>
      {segmented ? (
        <View role="tablist" aria-label={label} style={styles.segmented}>
          {marker}
          {tabs}
        </View>
      ) : (
        <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} style={styles.underline}>
          <View role="tablist" aria-label={label} style={styles.row}>
            {marker}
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

/** The mark of the selected tab. It is mounted on the first measure, already in place, and slides after that. */
function Marker({ frame, segmented }: { frame: Frame; segmented: boolean }): ReactNode {
  const styles = useStyles();
  const x = useAnimatedNumber(frame.x);
  return (
    <View aria-hidden role="presentation" style={styles.layer}>
      <Animated.View
        style={[
          styles.marker,
          { width: frame.width, transform: [{ translateX: x }] },
          segmented
            ? [styles.markerSegment, styles.segmentSelected, { top: frame.y, height: frame.height }]
            : [styles.markerLine, { top: frame.y + frame.height - LINE, height: LINE }],
        ]}
      />
    </View>
  );
}
