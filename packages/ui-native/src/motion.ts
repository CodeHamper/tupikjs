import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Whether the system asks for less motion. Follows the setting while the app is open. */
export function useReduceMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let active = true;
    const update = (value: boolean): void => {
      if (active) setReduced(value);
    };
    // A platform that cannot answer keeps the default.
    AccessibilityInfo.isReduceMotionEnabled().then(update, () => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', update);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return reduced;
}
