import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { TOUCH_TARGET, announce } from '../a11y.js';
import { makeStyles, useTheme } from '../theme.js';
import { GlyphButton } from './GlyphButton.js';
import { Text } from './Text.js';
import { STATUS_MARK, statusPaint } from './tones.js';
import type { StatusTone } from './tones.js';

export interface AlertProps {
  /** What happened, in one sentence. */
  title: string;
  /** Detail and what to do next. */
  children?: string;
  /** Meaning of the message. */
  tone?: StatusTone;
  /** One action, written as a link. */
  action?: { label: string; onPress: () => void };
  /** Shows a close button and is called by it. */
  onDismiss?: () => void;
  /**
   * How it is announced. `off` for a message that is part of the screen, `polite` for one that appears after an
   * action, `assertive` for an error that stops the person.
   */
  live?: 'off' | 'polite' | 'assertive';
  style?: StyleProp<ViewStyle>;
}

const useStyles = makeStyles(({ radius, space }) => ({
  alert: { flexDirection: 'row', gap: space[3], paddingLeft: space[4], borderWidth: 1, borderRadius: radius.lg },
  mark: {
    width: 20,
    height: 20,
    marginTop: space['3.5'],
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderRadius: radius.full,
  },
  markText: { fontSize: 12, lineHeight: 16 },
  body: { flex: 1, gap: space['0.5'], paddingVertical: space['3.5'], paddingRight: space[4] },
  action: { alignSelf: 'flex-start', minHeight: TOUCH_TARGET, justifyContent: 'center', marginBottom: -space['2.5'] },
  pressed: { opacity: 0.6 },
}));

/** Message in the flow of the screen. */
export function Alert({ title, children, tone = 'info', action, onDismiss, live = 'off', style }: AlertProps): ReactNode {
  const styles = useStyles();
  const { colors, messages } = useTheme();
  const paint = statusPaint(colors, tone);

  useEffect(() => {
    if (live !== 'off') announce(children === undefined ? title : `${title}. ${children}`);
  }, [live, title, children]);

  return (
    <View
      {...(live === 'assertive' ? { role: 'alert' as const } : {})}
      aria-live={live}
      style={[styles.alert, { backgroundColor: paint.background, borderColor: paint.border }, style]}
    >
      <View aria-hidden style={[styles.mark, { borderColor: paint.accent }]}>
        <Text allowFontScaling={false} weight="bold" style={[styles.markText, { color: paint.accent }]}>
          {STATUS_MARK[tone]}
        </Text>
      </View>
      <View style={styles.body}>
        <Text variant="small" weight="semibold" style={{ color: paint.text }}>
          {title}
        </Text>
        {children === undefined ? null : (
          <Text variant="small" style={{ color: paint.text }}>
            {children}
          </Text>
        )}
        {action === undefined ? null : (
          <Pressable
            role="button"
            aria-label={action.label}
            onPress={action.onPress}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <Text variant="small" weight="semibold" style={{ color: paint.text, textDecorationLine: 'underline' }}>
              {action.label}
            </Text>
          </Pressable>
        )}
      </View>
      {onDismiss === undefined ? null : (
        <GlyphButton label={messages.close} glyph="×" color={paint.text} onPress={onDismiss} />
      )}
    </View>
  );
}
