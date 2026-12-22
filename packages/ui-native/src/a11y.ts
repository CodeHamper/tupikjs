import type { ComponentRef, RefObject } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import type { Text, TextInput, View } from 'react-native';
import type { Messages } from './messages.js';

/** Smallest side of a touch target, in dp. */
export const TOUCH_TARGET = 44;

/** Instance a `ref` on a native component gives. Read from the component, so it follows the installed React Native. */
export type ViewRef = ComponentRef<typeof View>;
export type TextRef = ComponentRef<typeof Text>;
export type TextInputRef = ComponentRef<typeof TextInput>;

/** Something that can take the focus of a screen reader or of the keyboard. */
export type FocusTarget = ViewRef | TextRef | TextInputRef;

/**
 * Attributes only the web has (`aria-invalid`, `aria-describedby`, ...). React Native has no type for them and native
 * views do not know them, so they are left out there.
 */
export function webOnly(props: Readonly<Record<`aria-${string}`, string | number | boolean | undefined>>): object {
  return Platform.OS === 'web' ? props : {};
}

/** Speaks a message on iOS, which has no live regions. Android and the web read the `aria-live` view themselves. */
export function announce(message: string): void {
  if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message);
}

/** Moves the focus of the screen reader (native) or of the keyboard (web) to a component. */
export function moveFocus(ref: RefObject<FocusTarget | null>): void {
  const target = ref.current;
  if (target === null) return;
  // The panel may still be below the screen, on its way in: scrolling to it would push the page.
  if (Platform.OS === 'web') (target as { focus: (options?: { preventScroll: boolean }) => void }).focus({ preventScroll: true });
  else AccessibilityInfo.sendAccessibilityEvent(target, 'focus');
}

export interface FieldDescription {
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
  required?: boolean | undefined;
}

/**
 * Accessible name and description of a field. The web has `aria-invalid`, `aria-required` and `aria-describedby`;
 * native has none of them, so there the state goes into the name, which is always read, and the hint into the hint.
 */
export function describeField(
  { label, hint, error, required }: FieldDescription,
  messages: Messages,
  ids: { hint: string; error: string },
): object {
  if (Platform.OS === 'web') {
    const describedBy = [error ? ids.error : '', hint ? ids.hint : ''].filter(Boolean).join(' ');
    return {
      'aria-label': label,
      'aria-invalid': error ? true : undefined,
      'aria-required': required ? true : undefined,
      'aria-describedby': describedBy === '' ? undefined : describedBy,
    };
  }
  const state = [required ? messages.required : '', error ? `${messages.invalid}: ${error}` : ''].filter(Boolean);
  return {
    'aria-label': [label, ...state].join(', '),
    ...(hint ? { accessibilityHint: hint } : {}),
  };
}

/** Selected state of a control that is not a tab: `aria-selected` on native, `aria-pressed` on a web button. */
export function selectedState(selected: boolean): object {
  return Platform.OS === 'web' ? { 'aria-pressed': selected } : { 'aria-selected': selected };
}

/**
 * On the web, a press with the space bar for the roles react-native-web only gives Enter to (tab, checkbox, switch,
 * radio). Native platforms do this by themselves.
 */
export function pressOnSpace(press: () => void): object {
  if (Platform.OS !== 'web') return {};
  return {
    onKeyDown: (event: { key: string; preventDefault: () => void }) => {
      if (event.key !== ' ') return;
      event.preventDefault();
      press();
    },
  };
}
