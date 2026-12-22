import { Fragment, useEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { Animated, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { usePresence } from '../animation.js';
import { moveFocus, webOnly } from '../a11y.js';
import type { FocusTarget, TextInputRef, TextRef, ViewRef } from '../a11y.js';
import { makeStyles, useTheme } from '../theme.js';
import { IconButton } from './IconButton.js';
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
  /** Field that takes the focus on opening, with the keyboard. The default is the title, read by the screen reader. */
  initialFocusRef?: RefObject<TextInputRef | null>;
  /** Called when it has left the screen. Open another `Sheet` here, not in `onClose`: iOS shows one at a time. */
  onClosed?: () => void;
  /** Component that gets the focus back after closing: usually the button that opened it. */
  returnFocusRef?: RefObject<FocusTarget | null>;
  testID?: string;
}

const useStyles = makeStyles(({ colors, space, radius, shadows, insets }) => ({
  root: { flex: 1 },
  leaving: { pointerEvents: 'none' },
  sheetRoot: { justifyContent: 'flex-end', paddingTop: insets.top + space[6] },
  dialogRoot: {
    justifyContent: 'center',
    paddingTop: insets.top + space[4],
    paddingBottom: insets.bottom + space[4],
    paddingLeft: insets.left + space[4],
    paddingRight: insets.right + space[4],
  },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  shade: { flex: 1, backgroundColor: colors.overlay },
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

/** Without this list, the native modal of iOS only accepts portrait and turns the whole app when it opens. */
const ORIENTATIONS = ['portrait', 'portrait-upside-down', 'landscape', 'landscape-left', 'landscape-right'] as const;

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
  initialFocusRef,
  onClosed,
  returnFocusRef,
  testID,
}: SheetProps): ReactNode {
  const styles = useStyles();
  const { colors, messages } = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const panelRef = useRef<ViewRef>(null);
  const titleRef = useRef<TextRef>(null);
  const { mounted, progress } = usePresence(open);

  // The state of the content starts over with each opening, even one that comes before the last exit ended.
  const [opening, setOpening] = useState({ open, count: 0 });
  if (opening.open !== open) setOpening({ open, count: opening.count + (open ? 1 : 0) });

  // The app often clears the content when it closes. What leaves the screen is what was there.
  const content = { title, description, children, footer };
  const last = useRef(content);
  const shown = open ? content : last.current;
  useEffect(() => {
    if (open) last.current = content;
  });

  // Read from a ref, so a new function in each render does not run the effect again.
  const afterClose = useRef<() => void>(() => undefined);
  useEffect(() => {
    afterClose.current = () => {
      // On the web the modal already gives the focus back to what had it.
      if (returnFocusRef !== undefined && Platform.OS !== 'web') moveFocus(returnFocusRef);
      onClosed?.();
    };
  });
  const wasMounted = useRef(mounted);
  useEffect(() => {
    if (wasMounted.current && !mounted) afterClose.current();
    wasMounted.current = mounted;
  }, [mounted]);

  const close = (): void => {
    if (open) onClose();
  };
  const isSheet = presentation === 'sheet';
  // A sheet comes from below the screen. In a browser, content outside the window can be scrolled to: there it fades.
  const slides = isSheet && Platform.OS !== 'web';
  const distance = slides ? windowHeight : isSheet ? 64 : 12;
  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      supportedOrientations={[...ORIENTATIONS]}
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}
      onShow={() => {
        if (initialFocusRef?.current) initialFocusRef.current.focus();
        else moveFocus(Platform.OS === 'web' ? panelRef : titleRef);
      }}
      {...webOnly({ 'aria-label': shown.title })}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={[styles.root, isSheet ? styles.sheetRoot : styles.dialogRoot, !open && styles.leaving]}
      >
        <Pressable
          // The close button does the same for assistive technology and for the keyboard.
          aria-hidden
          tabIndex={-1}
          accessible={false}
          style={styles.backdrop}
          onPress={dismissOnBackdrop ? close : undefined}
          testID={testID === undefined ? 'sheet-backdrop' : `${testID}-backdrop`}
        >
          <Animated.View style={[styles.shade, { opacity: progress }]} />
        </Pressable>
        <Animated.View
          ref={panelRef}
          tabIndex={-1}
          {...(Platform.OS === 'web' ? {} : { 'aria-modal': true })}
          onAccessibilityEscape={close}
          style={[
            styles.panel,
            isSheet ? styles.sheet : styles.dialog,
            {
              opacity: slides ? 1 : progress,
              transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
            },
          ]}
          {...(testID === undefined ? {} : { testID })}
        >
          <View style={styles.header}>
            <View style={styles.titles}>
              <Text ref={titleRef} variant="title">
                {shown.title}
              </Text>
              {shown.description === undefined ? null : (
                <Text variant="small" tone="muted">
                  {shown.description}
                </Text>
              )}
            </View>
            <IconButton label={messages.close} icon="x" color={colors.fgMuted} onPress={close} />
          </View>
          <Fragment key={opening.count}>
            {scroll ? (
              <ScrollView style={styles.body} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
                {shown.children}
              </ScrollView>
            ) : (
              <View style={[styles.body, styles.content]}>{shown.children}</View>
            )}
          </Fragment>
          {shown.footer === undefined ? null : <View style={styles.footer}>{shown.footer}</View>}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
