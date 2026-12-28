import { fireEvent } from '@testing-library/dom';

/** What a browser does with an edit: it changes the text, leaves the caret after it, and then tells the page. */
export function edit(field: HTMLInputElement, text: string, caret = text.length, inputType = 'insertText'): void {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, text);
  field.setSelectionRange(caret, caret);
  field.dispatchEvent(new InputEvent('input', { bubbles: true, inputType }));
}

/** Types at the caret, one character at a time. */
export function type(field: HTMLInputElement, text: string): void {
  for (const char of text) {
    const at = field.selectionStart ?? field.value.length;
    edit(field, field.value.slice(0, at) + char + field.value.slice(field.selectionEnd ?? at), at + 1);
  }
}

/** Backspace, or Delete with `forward`. */
export function erase(field: HTMLInputElement, forward = false): void {
  const at = field.selectionStart ?? field.value.length;
  const from = forward ? at : at - 1;
  if (from < 0 || from >= field.value.length) return;
  edit(field, field.value.slice(0, from) + field.value.slice(from + 1), from, forward ? 'deleteContentForward' : 'deleteContentBackward');
}

/** A key on the element with the focus. Answers whether the browser still acts on it. */
export const key = (name: string, init: KeyboardEventInit = {}): boolean => fireEvent.keyDown(document.activeElement ?? document.body, { key: name, ...init });
