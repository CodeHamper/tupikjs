import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { makeStyles } from '../theme.js';
import { Text } from './Text.js';

export type CardVariant = 'default' | 'muted' | 'elevated';

interface CardBase {
  /** Title of the card, a heading. */
  title?: string;
  /** One or two lines under the title. */
  description?: string;
  /** Drawing or badge at the end of the title row. */
  trailing?: ReactNode;
  children?: ReactNode;
  /** Surface: `muted` for secondary content, `elevated` for the one card that stands out. */
  variant?: CardVariant;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export type CardProps = CardBase &
  (
    | {
        /** Makes the whole card one button. Do not put another control inside it. */
        onPress: () => void;
        /** Accessible name of the pressable card: what it opens. */
        accessibilityLabel: string;
        footer?: never;
      }
    | {
        onPress?: never;
        accessibilityLabel?: never;
        /** Actions of the card, in a row at the end. */
        footer?: ReactNode;
      }
  );

const useStyles = makeStyles(({ colors, space, radius, shadows }) => ({
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    backgroundColor: colors.surface,
    padding: space[4],
    gap: space[3],
  },
  default: { boxShadow: shadows.xs },
  muted: { backgroundColor: colors.surface2, borderColor: 'transparent' },
  elevated: { boxShadow: shadows.md },
  pressed: { backgroundColor: colors.surface2, borderColor: colors.borderStrong },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: space[3] },
  titles: { flex: 1, gap: space[1] },
  footer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: space[2] },
}));

/** Surface that groups one subject. */
export function Card({
  title,
  description,
  trailing,
  children,
  variant = 'default',
  style,
  testID,
  onPress,
  accessibilityLabel,
  footer,
}: CardProps): ReactNode {
  const styles = useStyles();
  const content = (
    <>
      {title === undefined && description === undefined && trailing === undefined ? null : (
        <View style={styles.header}>
          <View style={styles.titles}>
            {title === undefined ? null : <Text variant="heading">{title}</Text>}
            {description === undefined ? null : (
              <Text variant="small" tone="muted">
                {description}
              </Text>
            )}
          </View>
          {trailing}
        </View>
      )}
      {children}
      {footer === undefined ? null : <View style={styles.footer}>{footer}</View>}
    </>
  );
  const id = testID === undefined ? {} : { testID };
  if (onPress === undefined) {
    return (
      <View style={[styles.card, styles[variant], style]} {...id}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      role="button"
      aria-label={accessibilityLabel}
      onPress={onPress}
      style={({ pressed }) => [styles.card, styles[variant], pressed && styles.pressed, style]}
      {...id}
    >
      {content}
    </Pressable>
  );
}
