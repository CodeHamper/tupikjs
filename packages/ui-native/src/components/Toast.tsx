import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { AccessibilityInfo, Animated, Platform, Pressable, View } from 'react-native';
import { TOUCH_TARGET, announce } from '../a11y.js';
import type { ViewRef } from '../a11y.js';
import { usePresence } from '../animation.js';
import { useKeyboardOverlap } from '../keyboard.js';
import { makeStyles, useTheme } from '../theme.js';
import { IconButton } from './IconButton.js';
import { StatusIcon } from './StatusIcon.js';
import { Text } from './Text.js';
import type { StatusTone } from './tones.js';

export interface ToastOptions {
  /** What happened, in one short sentence. */
  title: string;
  /** Detail, when the title is not enough. */
  description?: string;
  /** Meaning of the message. */
  tone?: StatusTone;
  /** One action (undo, see). A toast with an action stays until the person closes it. */
  action?: { label: string; onPress: () => void };
  /**
   * Time on screen in ms, 5000 by default. The system may extend it for who needs more time, and it does not run while the
   * person touches the toast, points at it or has the focus in it.
   */
  duration?: number;
}

export interface ToastApi {
  /** Shows a toast and returns its id. */
  show: (options: ToastOptions) => number;
  /** Closes a toast. An id that is no longer on screen does nothing. */
  dismiss: (id: number) => void;
}

interface ToastEntry extends ToastOptions {
  id: number;
  /** On its way out: still drawn, no longer counted. */
  leaving: boolean;
  /** Under a finger, a mouse or the focus: its time does not run. */
  held: boolean;
}

/** Toasts on screen at the same time. */
const MAX_TOASTS = 3;

/**
 * One toast too many makes the oldest leave: one with an action only when every other has one, since it may be the undo, and
 * one the person is touching only when there is no other.
 */
function makeRoom(toasts: readonly ToastEntry[]): readonly ToastEntry[] {
  const staying = toasts.filter((toast) => !toast.leaving);
  if (staying.length <= MAX_TOASTS) return toasts;
  const older = staying.slice(0, -1);
  const free = older.filter((toast) => !toast.held);
  const out = free.find((toast) => toast.action === undefined) ?? free[0] ?? older[0];
  return toasts.map((toast) => (toast === out ? { ...toast, leaving: true } : toast));
}

const DEFAULT_DURATION = 5000;
/** Least time left when the person lets go, so the toast does not leave from under the finger. The same as in `@tupik/ui`. */
const MIN_LEFT = 1000;

const ToastContext = createContext<ToastApi | undefined>(undefined);

const useStyles = makeStyles(({ colors, space, radius, shadows, insets }) => ({
  screen: { flex: 1 },
  region: {
    position: 'absolute',
    left: insets.left + space[4],
    right: insets.right + space[4],
    alignItems: 'center',
    gap: space[2],
  },
  toast: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 440,
    gap: space[3],
    paddingLeft: space[4],
    backgroundColor: colors.inverse,
    borderRadius: radius.lg,
    boxShadow: shadows.lg,
  },
  leaving: { pointerEvents: 'none' },
  mark: { marginTop: space[3] },
  body: { flex: 1, paddingVertical: space[3], gap: space['0.5'] },
  action: { alignSelf: 'flex-start', minHeight: TOUCH_TARGET, justifyContent: 'center', marginBottom: -space[2] },
  actionText: { textDecorationLine: 'underline' },
  pressed: { opacity: 0.6 },
}));

export interface ToastProviderProps {
  children: ReactNode;
}

/** Holds the region where toasts appear. Put it inside `ThemeProvider`, around the screens. */
export function ToastProvider({ children }: ToastProviderProps): ReactNode {
  const styles = useStyles();
  const { insets, space } = useTheme();
  const screenRef = useRef<ViewRef>(null);
  const keyboard = useKeyboardOverlap(screenRef);
  const [toasts, setToasts] = useState<readonly ToastEntry[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.map((toast) => (toast.id === id ? { ...toast, leaving: true } : toast)));
  }, []);
  const remove = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);
  const hold = useCallback((id: number, held: boolean) => {
    setToasts((current) => current.map((toast) => (toast.id === id ? { ...toast, held } : toast)));
  }, []);
  const show = useCallback((options: ToastOptions) => {
    const id = nextId.current++;
    setToasts((current) => makeRoom([...current, { ...options, id, leaving: false, held: false }]));
    announce(options.description === undefined ? options.title : `${options.title}. ${options.description}`);
    return id;
  }, []);
  const api = useMemo<ToastApi>(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <ToastContext.Provider value={api}>
      <View ref={screenRef} style={styles.screen}>
        {children}
        {/* Always mounted: a live region that appears with its content is not announced. */}
        <View
          role="status"
          aria-live="polite"
          pointerEvents="box-none"
          style={[styles.region, { bottom: Math.max(insets.bottom, keyboard) + space[4] }]}
        >
          {toasts.map((toast) => (
            <ToastCard key={toast.id} toast={toast} onDismiss={dismiss} onHold={hold} onLeft={remove} />
          ))}
        </View>
      </View>
    </ToastContext.Provider>
  );
}

interface ToastCardProps {
  toast: ToastEntry;
  onDismiss: (id: number) => void;
  /** The person took the toast, or let go of it. */
  onHold: (id: number, held: boolean) => void;
  /** The exit ended. */
  onLeft: (id: number) => void;
}

function ToastCard({ toast, onDismiss, onHold, onLeft }: ToastCardProps): ReactNode {
  const styles = useStyles();
  const { colors, messages } = useTheme();
  const { id, leaving, held, title, description, tone = 'success', action, duration = DEFAULT_DURATION } = toast;
  const { mounted, progress } = usePresence(!leaving);
  const persistent = action !== undefined;

  useEffect(() => {
    if (!mounted) onLeft(id);
  }, [mounted, onLeft, id]);

  const holds = useRef(new Set<'touch' | 'pointer' | 'focus'>());
  const take = (by: 'touch' | 'pointer' | 'focus') => (): void => {
    holds.current.add(by);
    onHold(id, true);
  };
  const letGo = (by: 'touch' | 'pointer' | 'focus') => (): void => {
    holds.current.delete(by);
    if (holds.current.size === 0) onHold(id, false);
  };

  /** Time left, once it started to run. */
  const left = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (persistent || held) return undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let started = 0;
    let active = true;
    const run = (time: number): void => {
      if (!active) return;
      left.current = time;
      started = Date.now();
      timer = setTimeout(() => onDismiss(id), time);
    };
    if (left.current === undefined) void recommendedTimeout(duration).then(run);
    else run(Math.max(left.current, MIN_LEFT));
    return () => {
      active = false;
      if (timer === undefined || left.current === undefined) return;
      clearTimeout(timer);
      left.current -= Date.now() - started;
    };
  }, [persistent, held, duration, id, onDismiss]);

  return (
    <Animated.View
      onTouchStart={take('touch')}
      onTouchEnd={letGo('touch')}
      onTouchCancel={letGo('touch')}
      // Only a mouse: after a tap, a browser sends the enter of a pointer that never leaves.
      onPointerEnter={(event) => {
        if (event.nativeEvent.pointerType === 'mouse') take('pointer')();
      }}
      onPointerLeave={letGo('pointer')}
      onFocus={take('focus')}
      onBlur={letGo('focus')}
      style={[
        styles.toast,
        leaving && styles.leaving,
        { opacity: progress, transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }) }] },
      ]}
    >
      <StatusIcon tone={tone} color={colors.onInverse} style={styles.mark} />
      <View style={styles.body}>
        <Text variant="small" weight="semibold" tone="inverse">
          {title}
        </Text>
        {description === undefined ? null : (
          <Text variant="small" tone="inverse">
            {description}
          </Text>
        )}
        {action === undefined ? null : (
          <Pressable
            role="button"
            aria-label={action.label}
            onPress={() => {
              action.onPress();
              onDismiss(id);
            }}
            style={({ pressed }) => [styles.action, pressed && styles.pressed]}
          >
            <Text variant="small" weight="semibold" tone="inverse" style={styles.actionText}>
              {action.label}
            </Text>
          </Pressable>
        )}
      </View>
      <IconButton label={messages.close} icon="x" color={colors.onInverse} onPress={() => onDismiss(id)} />
    </Animated.View>
  );
}

/** Time a message should stay, following the "time to take action" setting of Android. */
async function recommendedTimeout(duration: number): Promise<number> {
  if (Platform.OS !== 'android') return duration;
  try {
    return await AccessibilityInfo.getRecommendedTimeoutMillis(duration);
  } catch {
    return duration;
  }
}

/** Shows and closes toasts. Throws outside a `ToastProvider`. */
export function useToast(): ToastApi {
  const api = useContext(ToastContext);
  if (api === undefined) {
    throw new Error('@tupik/ui-native: no ToastProvider above this component. Put <ToastProvider> inside <ThemeProvider>.');
  }
  return api;
}
