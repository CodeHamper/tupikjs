import { useRef } from 'react';
import type { ReactNode } from 'react';
import { Platform, RefreshControl, ScrollView, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import type { ViewRef } from '../a11y.js';
import { useKeyboardOverlap } from '../keyboard.js';
import { makeStyles, useTheme } from '../theme.js';

export interface ScreenProps {
  /** Content, in a column with 20 dp between its parts. */
  children?: ReactNode;
  /** Whether the content scrolls. Turn it off when it is a list that scrolls by itself. */
  scroll?: boolean;
  /** Actions that stay at the bottom, above the keyboard and the system bar. */
  footer?: ReactNode;
  /** Keeps the content out of the status bar. Turn it on when there is no header above the screen. */
  safeTop?: boolean;
  /** Largest width of the content, centred on a tablet. */
  maxWidth?: number;
  /** Loads the content again when the person pulls it down. Not on the web, and not with `scroll` off. */
  onRefresh?: () => void;
  /** Whether that load is running. */
  refreshing?: boolean;
  /** Style of the content: `gap`, padding. */
  style?: StyleProp<ViewStyle>;
}

const useStyles = makeStyles(({ colors, space, insets }) => ({
  screen: { flex: 1, backgroundColor: colors.canvas },
  body: { flex: 1 },
  content: {
    width: '100%',
    alignSelf: 'center',
    gap: space[5],
    paddingTop: space[4],
    paddingBottom: space[8],
    paddingLeft: insets.left + space[4],
    paddingRight: insets.right + space[4],
  },
  fixed: { flex: 1, paddingBottom: 0 },
  footer: { backgroundColor: colors.surface, borderTopWidth: 1, borderColor: colors.border },
  actions: {
    width: '100%',
    alignSelf: 'center',
    gap: space[2],
    paddingTop: space[3],
    paddingLeft: insets.left + space[4],
    paddingRight: insets.right + space[4],
  },
}));

/** Base of a screen: background, safe area, keyboard, scroll and a comfortable width on a tablet. */
export function Screen({
  children,
  scroll = true,
  footer,
  safeTop = false,
  maxWidth = 640,
  onRefresh,
  refreshing = false,
  style,
}: ScreenProps): ReactNode {
  const styles = useStyles();
  const { colors, insets, space } = useTheme();
  const ref = useRef<ViewRef>(null);
  // On iOS a scroll view makes room for the keyboard by itself, and brings the field into view.
  const native = Platform.OS === 'ios' && scroll && footer === undefined;
  const keyboard = useKeyboardOverlap(ref, !native);
  const bottom = keyboard > 0 ? 0 : insets.bottom;
  const content: StyleProp<ViewStyle> = [
    styles.content,
    { maxWidth },
    footer === undefined && { paddingBottom: bottom + space[8] },
  ];
  return (
    <View ref={ref} style={[styles.screen, { paddingTop: safeTop ? insets.top : 0, paddingBottom: keyboard }]}>
      {scroll ? (
        <ScrollView
          style={styles.body}
          contentContainerStyle={[content, style]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          automaticallyAdjustKeyboardInsets
          {...(onRefresh === undefined || Platform.OS === 'web'
            ? {}
            : {
                refreshControl: (
                  <RefreshControl
                    refreshing={refreshing}
                    onRefresh={onRefresh}
                    tintColor={colors.primary}
                    colors={[colors.primary]}
                    progressBackgroundColor={colors.surface}
                  />
                ),
              })}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[content, styles.fixed, style]}>{children}</View>
      )}
      {footer === undefined ? null : (
        <View style={styles.footer}>
          <View style={[styles.actions, { maxWidth, paddingBottom: bottom + space[3] }]}>{footer}</View>
        </View>
      )}
    </View>
  );
}
