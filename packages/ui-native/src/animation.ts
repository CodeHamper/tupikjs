import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Platform } from 'react-native';
import { useTheme } from './theme.js';

/** The web has no native driver: asking for it only prints a warning. */
export const nativeDriver = (): boolean => Platform.OS !== 'web';

export interface Presence {
  /** Whether to render: stays true until the exit ends. */
  mounted: boolean;
  /** 0 is out, 1 is in place. Use it in `opacity` and `transform`, the styles the native driver moves. */
  progress: Animated.Value;
}

/**
 * Entrance and exit of something that comes and goes. The content stays mounted while it leaves, a change of mind in the
 * middle continues from where it is, and with reduced motion both are immediate.
 *
 * ```tsx
 * const { mounted, progress } = usePresence(open);
 * return mounted ? <Animated.View style={{ opacity: progress }}>…</Animated.View> : null;
 * ```
 */
export function usePresence(visible: boolean): Presence {
  const { reduced, duration, durationSlow, easeOut, easeInOut } = useTheme().motion;
  const [mounted, setMounted] = useState(visible);
  const [progress] = useState(() => new Animated.Value(0));
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) return undefined;
    const leave = (): void => {
      if (!visible) setMounted(false);
    };
    if (reduced) {
      progress.setValue(visible ? 1 : 0);
      leave();
      return undefined;
    }
    const animation = Animated.timing(progress, {
      toValue: visible ? 1 : 0,
      duration: visible ? durationSlow : duration,
      easing: visible ? Easing.bezier(...easeOut) : Easing.bezier(...easeInOut),
      useNativeDriver: nativeDriver(),
      isInteraction: false,
    });
    // `finished` is false when the animation is stopped: by the unmount, or because it changed direction.
    animation.start(({ finished }) => {
      if (finished) leave();
    });
    return () => animation.stop();
  }, [visible, mounted, reduced, progress, duration, durationSlow, easeOut, easeInOut]);

  return { mounted: mounted || visible, progress };
}

export interface PressScale {
  /** For the `Pressable`. */
  handlers: { onPressIn: () => void; onPressOut: () => void };
  /** For an `Animated.View` inside it, so the touch area does not shrink with the drawing. */
  style: { transform: { scale: Animated.Value }[] };
}

/** A control that gives in a little under the finger. Nothing moves with reduced motion. */
export function usePressScale(to = 0.97): PressScale {
  const { reduced } = useTheme().motion;
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => () => scale.stopAnimation(), [scale]);
  return useMemo(() => {
    const move = (toValue: number) => (): void => {
      Animated.spring(scale, { toValue, speed: 40, bounciness: 0, useNativeDriver: nativeDriver(), isInteraction: false }).start();
    };
    return {
      // Always back to 1: the setting may change in the middle of a press.
      handlers: { onPressIn: reduced ? () => undefined : move(to), onPressOut: move(1) },
      style: { transform: [{ scale }] },
    };
  }, [scale, reduced, to]);
}

/** A value that follows a number: jumps on the first render and with reduced motion, moves after that. */
export function useAnimatedNumber(target: number): Animated.Value {
  const { reduced, duration, easeOut } = useTheme().motion;
  const [value] = useState(() => new Animated.Value(target));
  useEffect(() => {
    if (reduced) {
      value.setValue(target);
      return undefined;
    }
    const animation = Animated.timing(value, {
      toValue: target,
      duration,
      easing: Easing.bezier(...easeOut),
      useNativeDriver: nativeDriver(),
      isInteraction: false,
    });
    animation.start();
    return () => animation.stop();
  }, [value, target, reduced, duration, easeOut]);
  return value;
}
