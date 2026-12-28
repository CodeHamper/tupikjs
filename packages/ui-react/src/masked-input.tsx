import { forwardRef, useReducer, useRef, type ChangeEvent, type ComponentPropsWithoutRef } from 'react';
import { classes, useBrowserLayoutEffect, useSharedRef } from './internal.js';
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
export const MaskedInput = forwardRef<HTMLInputElement, MaskedInputProps>(function MaskedInput({ mask, value, defaultValue, onValueChange, onChange, className, ...rest }, ref) {
  const rules = maskOf(mask);
  const format = (text: string): string => rules.format(rules.clean(text));
  const [input, attach] = useSharedRef(ref);
  const shown = value === undefined ? undefined : format(value);
  /** The text before the edit: a shorter one is a deletion, for browsers that do not say. */
  const before = useRef(shown ?? format(defaultValue ?? ''));
  const [, sync] = useReducer((count: number) => count + 1, 0);

  // Preact does not put a refused value back by itself.
  useBrowserLayoutEffect(() => {
    if (shown === undefined || !input.current) return;
    if (input.current.value !== shown) input.current.value = shown;
    before.current = shown;
  });

  const changed = (event: ChangeEvent<HTMLInputElement>): void => {
    const field = event.currentTarget;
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

  return (
    <input
      type="text"
      {...rules.input}
      {...rest}
      {...(shown === undefined ? { defaultValue: format(defaultValue ?? '') } : { value: shown })}
      ref={attach}
      className={classes('input', className)}
      onChange={changed}
    />
  );
});
