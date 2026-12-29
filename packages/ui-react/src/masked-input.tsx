import { forwardRef, useReducer, useRef, useState, type ChangeEvent, type ComponentPropsWithoutRef, type CompositionEvent } from 'react';
import { classes, useBrowserLayoutEffect, useFormReset, useSharedRef } from './internal.js';
import { caretAfter, maskOf, type Mask, type MaskName } from './masks.js';

export interface MaskedInputProps extends Omit<ComponentPropsWithoutRef<'input'>, 'value' | 'defaultValue'> {
  /** `phone`, `cpf`, `cnpj`, `cep`, `currency`, or a mask of your own. */
  readonly mask: MaskName | Mask;
  /** The value without punctuation, when the application keeps it. A formatted one is accepted too. */
  readonly value?: string | undefined;
  readonly defaultValue?: string | undefined;
  /** `value` is what to store (`11987654321`, or the cents of an amount) and `formatted` what the field shows. */
  readonly onValueChange?: ((value: string, formatted: string) => void) | undefined;
}

/**
 * `<input class="input">` that writes the punctuation while the person types, and keeps the caret in its place when they edit the
 * middle. The label, the hint and the error are markup of yours, as for any field. A form sends the formatted text.
 */
export const MaskedInput = forwardRef<HTMLInputElement, MaskedInputProps>(function MaskedInput(
  { mask, value, defaultValue, onValueChange, onChange, onCompositionStart, onCompositionEnd, className, ...rest },
  ref,
) {
  const rules = maskOf(mask);
  const format = (text: string): string => rules.format(rules.clean(text));
  const [input, attach] = useSharedRef(ref);
  const shown = value === undefined ? undefined : format(value);
  /** The text before the edit: a shorter one is a deletion, for browsers that do not say. */
  const before = useRef(shown ?? format(defaultValue ?? ''));
  const [, sync] = useReducer((count: number) => count + 1, 0);
  /** An IME composition owns the text until its end: formatting it before would move the caret of the IME. */
  const composing = useRef(false);
  /** The text of the input event that ended a composition, for the native input some browsers fire after it. */
  const emitted = useRef<string | null>(null);
  /** What the IME wrote, while a controlled field must show it without telling the application yet. */
  const [draft, setDraft] = useState<string | null>(null);

  // Preact does not put a refused value back by itself.
  useBrowserLayoutEffect(() => {
    if (shown === undefined || !input.current || composing.current) return;
    if (input.current.value !== shown) input.current.value = shown;
    before.current = shown;
  });
  // `preact/compat` empties a controlled field on a reset without rendering it again; the sync runs the effect above.
  useFormReset(input, () => {
    composing.current = false;
    emitted.current = null;
    if (value !== undefined) setDraft(null);
    if (shown === undefined) before.current = format(defaultValue ?? '');
    sync();
  });

  const changed = (event: ChangeEvent<HTMLInputElement>): void => {
    if (composing.current) {
      // A controlled field renders the raw text so React does not put the value of the application back.
      if (value !== undefined) setDraft(event.currentTarget.value);
      return;
    }
    const field = event.currentTarget;
    if (emitted.current !== null) {
      const last = emitted.current;
      emitted.current = null;
      // Some browsers send a native input with the already formatted text after compositionend.
      if (field.value === last) return;
    }
    const text = field.value;
    const kind = (event.nativeEvent as InputEvent).inputType as string | undefined;
    const deleted = kind ? kind.startsWith('delete') : text.length < before.current.length;
    let next = rules.clean(text);
    // An amount never runs out of digits (0,05 becomes 0,00): deleting down to zero is how the field gets empty.
    if (rules.fromEnd && deleted && next === '0') next = '';
    const formatted = rules.format(next);
    const caret = caretAfter(rules, text, field.selectionStart ?? text.length, formatted, !deleted ? 'insert' : kind === 'deleteContentForward' ? 'forward' : 'back');
    before.current = formatted;
    if (text !== formatted) {
      field.value = formatted;
      // Only a field with the focus has a caret to place: in some browsers setting it moves the focus.
      if (field.ownerDocument.activeElement === field) field.setSelectionRange(caret, caret);
    }
    onChange?.(event);
    onValueChange?.(next, formatted);
    if (value !== undefined) sync();
  };

  const started = (event: CompositionEvent<HTMLInputElement>): void => {
    composing.current = true;
    onCompositionStart?.(event);
  };
  const ended = (event: CompositionEvent<HTMLInputElement>): void => {
    const wasComposing = composing.current;
    composing.current = false;
    const field = event.currentTarget;
    onCompositionEnd?.(event);
    if (!wasComposing) return;
    if (value !== undefined) setDraft(null);
    if (field.disabled || field.readOnly) return;
    const text = field.value;
    const next = rules.clean(text);
    if (next === rules.clean(before.current)) {
      if (text !== before.current) Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, before.current);
      return;
    }
    const formatted = rules.format(next);
    before.current = formatted;
    const caret = caretAfter(rules, text, field.selectionStart ?? text.length, formatted, 'insert');
    // Write around React's value tracker so the input event that follows reaches `onChange`; a text already
    // formatted has no change for it to see, so a sentinel goes through the tracked setter first.
    if (text === formatted) field.value = `${formatted}\u0000`;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, formatted);
    if (field.ownerDocument.activeElement === field) field.setSelectionRange(caret, caret);
    field.dispatchEvent(new Event('input', { bubbles: true }));
    emitted.current = formatted;
  };

  return (
    <input
      type="text"
      {...rules.input}
      {...rest}
      {...(shown === undefined ? { defaultValue: format(defaultValue ?? '') } : { value: draft ?? shown })}
      ref={attach}
      className={classes('input', className)}
      onChange={changed}
      onCompositionStart={started}
      onCompositionEnd={ended}
    />
  );
});
