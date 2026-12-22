import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { announce } from '../a11y.js';
import { canDraw } from '../icon.js';
import type { IconName } from '../icon.js';
import { makeStyles, useTheme } from '../theme.js';
import { Button } from './Button.js';
import { Icon } from './Icon.js';
import { Text } from './Text.js';

export interface EmptyStateProps {
  /** What is missing or what failed, in one sentence. */
  title: string;
  /** Why, and what to do now. */
  description?: string;
  /** Icon over the title. */
  icon?: IconName;
  /** `danger` for content that did not load. It is announced when it appears. */
  tone?: 'neutral' | 'danger';
  /** The way out: create the first item, clear the filter, try again. */
  action?: { label: string; onPress: () => void; icon?: IconName };
  style?: StyleProp<ViewStyle>;
}

const useStyles = makeStyles(({ colors, space, radius }) => ({
  empty: { alignItems: 'center', gap: space[4], paddingVertical: space[10], paddingHorizontal: space[4] },
  circle: {
    width: space[14],
    height: space[14],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.full,
    backgroundColor: colors.surface2,
  },
  danger: { backgroundColor: colors.dangerSoft },
  texts: { maxWidth: 360, gap: space[1] },
  centred: { textAlign: 'center' },
}));

/** What a list or a screen shows when it has nothing to show. */
export function EmptyState({ title, description, icon, tone = 'neutral', action, style }: EmptyStateProps): ReactNode {
  const styles = useStyles();
  const { icons } = useTheme();
  const failed = tone === 'danger';
  useEffect(() => {
    if (failed) announce(description === undefined ? title : `${title}. ${description}`);
  }, [failed, title, description]);
  return (
    <View {...(failed ? { role: 'alert' as const, 'aria-live': 'assertive' as const } : {})} style={[styles.empty, style]}>
      {icon === undefined || !canDraw(icons, icon) ? null : (
        <View aria-hidden style={[styles.circle, failed && styles.danger]}>
          <Icon name={icon} size="lg" tone={failed ? 'danger' : 'muted'} />
        </View>
      )}
      <View style={styles.texts}>
        <Text variant="heading" style={styles.centred}>
          {title}
        </Text>
        {description === undefined ? null : (
          <Text variant="small" tone="muted" style={styles.centred}>
            {description}
          </Text>
        )}
      </View>
      {action === undefined ? null : (
        <Button label={action.label} onPress={action.onPress} {...(action.icon === undefined ? {} : { icon: action.icon })} />
      )}
    </View>
  );
}
