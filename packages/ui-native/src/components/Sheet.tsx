import { useEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import { moveFocus, webOnly } from '../a11y.js';
import type { FocusTarget, TextRef, ViewRef } from '../a11y.js';
import { makeStyles, useTheme } from '../theme.js';
import { GlyphButton } from './GlyphButton.js';
import { Text } from './Text.js';

export interface SheetProps {
  /** Whether it is on screen. */
  open: boolean;
  /** Called by the close button, the area outside, the Android back button and the escape gesture. */
  onClose: () => void;
  /** Title and accessible name. */
  title: string;
  /** One or two lines under the title. */
  description?: string;
  children?: ReactNode;
  /** Actions, in a row that stays below the content. */
  footer?: ReactNode;
  /** `sheet` rises from the bottom; `dialog` is centred, for a short decision. */
  presentation?: 'sheet' | 'dialog';
  /** Whether a press outside closes it. Turn it off when closing loses what the person typed. */
  dismissOnBackdrop?: boolean;
  /** Whether the content scrolls. Turn it off when the content is a list that scrolls by itself. */
  scroll?: boolean;
  /** Component that gets the focus back after closing: usually the button that opened it. */
  returnFocusRef?: RefObject<FocusTarget | null>;
  testID?: string;
}

const useStyles = makeStyles(({ colors, space, radius, shadows, insets }) => ({
  root: { flex: 1 },
  sheetRoot: { justifyContent: 'flex-end', paddingTop: insets.top + space[6] },
  dialogRoot: {
    justifyContent: 'center',
    paddingTop: insets.top + space[4],
    paddingBottom: insets.bottom + space[4],
    paddingLeft: insets.left + space[4],
    paddingRight: insets.right + space[4],
  },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.overlay },
  panel: {
    flexShrink: 1,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    boxShadow: shadows.xl,
    overflow: 'hidden',
  },
  sheet: {
    borderTopWidth: 1,
    borderTopLeftRadius: radius['2xl'],
    borderTopRightRadius: radius['2xl'],
    paddingBottom: insets.bottom,
    paddingLeft: insets.left,
    paddingRight: insets.right,
  },
  dialog: { borderWidth: 1, borderRadius: radius['2xl'], maxWidth: 440 },
  header: { flexDirection: 'row', alignItems: 'flex-start', paddingLeft: space[5], paddingRight: space[2], paddingTop: space[2] },
  titles: { flex: 1, gap: space[1], paddingTop: space[2] },
  body: { flexShrink: 1 },
  content: { paddingHorizontal: space[5], paddingTop: space[3], paddingBottom: space[5], gap: space[4] },
  footer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: space[2],
    paddingHorizontal: space[5],
    paddingVertical: space[3],
    borderTopWidth: 1,
    borderColor: colors.border,
  },
}));

/** Content over the screen, on the native `Modal`: the rest of the app cannot be reached while it is open. */
export function Sheet({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  presentation = 'sheet',
  dismissOnBackdrop = true,
  scroll = true,
  returnFocusRef,
  testID,
}: SheetProps): ReactNode {
  const styles = useStyles();
  const { colors, messages, motion } = useTheme();
  const panelRef = useRef<ViewRef>(null);
  const titleRef = useRef<TextRef>(null);
  const wasOpen = useRef(open);
  // 0 is off screen, 1 is in place. Only the entrance moves; leaving is the fade of the native modal.
  const [progress] = useState(() => new Animated.Value(open ? 1 : 0));
  const { reduced, durationSlow, easeOut } = motion;

  useEffect(() => {
    if (!open) {
      progress.setValue(0);
      return undefined;
    }
    if (reduced) {
      progress.setValue(1);
      return undefined;
    }
    const animation = Animated.timing(progress, {
      toValue: 1,
      duration: durationSlow,
      easing: Easing.bezier(...easeOut),
      useNativeDriver: Platform.OS !== 'web',
    });
    animation.start();
    return () => animation.stop();
  }, [open, reduced, progress, durationSlow, easeOut]);

  useEffect(() => {
    // On the web the modal already gives the focus back to what had it.
    if (wasOpen.current && !open && returnFocusRef !== undefined && Platform.OS !== 'web') moveFocus(returnFocusRef);
    wasOpen.current = open;
  }, [open, returnFocusRef]);

  const isSheet = presentation === 'sheet';
  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
      onShow={() => moveFocus(Platform.OS === 'web' ? panelRef : titleRef)}
      {...webOnly({ 'aria-label': title })}
    >
      <KeyboardAvoidingView behavior="padding" style={[styles.root, isSheet ? styles.sheetRoot : styles.dialogRoot]}>
        <Pressable
          // The close button does the same for assistive technology and for the keyboard.
          aria-hidden
          tabIndex={-1}
          accessible={false}
          style={styles.backdrop}
          onPress={dismissOnBackdrop ? onClose : undefined}
          testID={testID === undefined ? 'sheet-backdrop' : `${testID}-backdrop`}
        />
        <Animated.View
          ref={panelRef}
          tabIndex={-1}
          {...(Platform.OS === 'web' ? {} : { 'aria-modal': true })}
          onAccessibilityEscape={onClose}
          style={[
            styles.panel,
            isSheet ? styles.sheet : styles.dialog,
            { transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [isSheet ? 64 : 12, 0] }) }] },
          ]}
          {...(testID === undefined ? {} : { testID })}
        >
          <View style={styles.header}>
            <View style={styles.titles}>
              <Text ref={titleRef} variant="title">
                {title}
              </Text>
              {description === undefined ? null : (
                <Text variant="small" tone="muted">
                  {description}
                </Text>
              )}
            </View>
            <GlyphButton label={messages.close} glyph="×" color={colors.fgMuted} onPress={onClose} />
          </View>
          {scroll ? (
            <ScrollView style={styles.body} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
              {children}
            </ScrollView>
          ) : (
            <View style={[styles.body, styles.content]}>{children}</View>
          )}
          {footer === undefined ? null : <View style={styles.footer}>{footer}</View>}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
