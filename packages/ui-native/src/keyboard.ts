import { useEffect, useState } from 'react';
import type { RefObject } from 'react';
import { Keyboard, Platform } from 'react-native';
import type { ViewRef } from './a11y.js';

/**
 * Height of the part of a view the keyboard covers, in dp. The view is measured when the keyboard comes, so a header
 * above it or a window the system already resized do not count twice. The web resizes by itself: always 0.
 */
export function useKeyboardOverlap(ref: RefObject<ViewRef | null>, enabled = true): number {
  const [overlap, setOverlap] = useState(0);
  useEffect(() => {
    if (!enabled || Platform.OS === 'web') return undefined;
    let active = true;
    // iOS says it before the keyboard moves; Android only after.
    const [showing, hiding] =
      Platform.OS === 'ios' ? (['keyboardWillShow', 'keyboardWillHide'] as const) : (['keyboardDidShow', 'keyboardDidHide'] as const);
    const show = Keyboard.addListener(showing, ({ endCoordinates }) => {
      ref.current?.measureInWindow((_x, y, _width, height) => {
        if (active) setOverlap(Math.max(0, y + height - endCoordinates.screenY));
      });
    });
    const hide = Keyboard.addListener(hiding, () => setOverlap(0));
    return () => {
      active = false;
      show.remove();
      hide.remove();
    };
  }, [ref, enabled]);
  return enabled ? overlap : 0;
}
