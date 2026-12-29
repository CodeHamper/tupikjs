import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef, StrictMode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MaskedInput, type MaskedInputProps } from '../src/index.js';
import { edit, erase, type } from './browser.js';

const field = () => screen.getByLabelText<HTMLInputElement>('Field');
const later = () => act(async () => { await new Promise((resolve) => setTimeout(resolve, 5)); });
function Kept({ refuse, onValueChange, initial = '', ...props }: Omit<MaskedInputProps, 'value'> & { refuse?: boolean; initial?: string }) {
  const [value, setValue] = useState(initial);
  return <MaskedInput aria-label="Field" {...props} value={value} onValueChange={(next, formatted) => { onValueChange?.(next, formatted); if (!refuse) setValue(next); }} />;
}

describe.each(['controlled', 'uncontrolled'] as const)('MaskedInput, %s', (kind) => {
  const mount = (props: Omit<MaskedInputProps, 'value' | 'defaultValue'> & { initial?: string }) => {
    const { initial = '', ...rest } = props;
    render(<StrictMode>{kind === 'controlled' ? <Kept {...rest} initial={initial} /> : <MaskedInput aria-label="Field" {...rest} defaultValue={initial} />}</StrictMode>);
    field().focus();
  };

  it('writes the punctuation while the person types, and tells both texts', () => {
    const onValueChange = vi.fn();
    mount({ mask: 'phone', onValueChange });
    act(() => type(field(), '11 98765x4321'));
    expect(field().value).toBe('(11) 98765-4321');
    expect(onValueChange).toHaveBeenLastCalledWith('11987654321', '(11) 98765-4321');
    act(() => type(field(), '9'));
    expect(field().value).toBe('(11) 98765-4321');
  });

  it('goes over the punctuation with Backspace and Delete, and does not get stuck', () => {
    mount({ mask: 'phone', initial: '11987654321' });
    act(() => { field().setSelectionRange(5, 5); erase(field()); });
    expect([field().value, field().selectionStart]).toEqual(['(11) 98765-4321', 3]);
    act(() => erase(field()));
    expect([field().value, field().selectionStart]).toEqual(['(19) 8765-4321', 2]);
    act(() => { field().setSelectionRange(9, 9); erase(field(), true); });
    expect(field().selectionStart).toBe(10);
    act(() => erase(field(), true));
    expect(field().value).toBe('(19) 8765-321');
  });

  it('keeps the caret where the person is editing', () => {
    mount({ mask: 'cpf', initial: '12345678909' });
    act(() => { field().setSelectionRange(2, 2); erase(field()); });
    expect([field().value, field().selectionStart]).toEqual(['134.567.890-9', 1]);
    act(() => type(field(), '2'));
    expect([field().value, field().selectionStart]).toEqual(['123.456.789-09', 2]);
  });

  it('types an amount from the cents up, and gets empty by deleting', () => {
    const onValueChange = vi.fn();
    mount({ mask: 'currency', onValueChange });
    act(() => type(field(), '123456'));
    expect(field().value).toBe('1.234,56');
    expect(onValueChange).toHaveBeenLastCalledWith('123456', '1.234,56');
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) { act(() => erase(field())); seen.push(field().value); }
    expect(seen).toEqual(['123,45', '12,34', '1,23', '0,12', '0,01', '']);
    expect(onValueChange).toHaveBeenLastCalledWith('', '');
    act(() => type(field(), '0'));
    expect(field().value).toBe('0,00');
  });

  it('sends the formatted text in a form', () => {
    mount({ mask: 'cep', initial: '01310100', name: 'cep' });
    const form = document.createElement('form');
    form.append(field().cloneNode());
    expect(new FormData(form).get('cep')).toBe('01310-100');
  });

  it('keeps the raw text while an IME composes, and formats once when a native input follows', async () => {
    const onValueChange = vi.fn();
    const onChange = vi.fn();
    const onCompositionStart = vi.fn();
    const onCompositionEnd = vi.fn();
    const props = { mask: 'cpf' as const, onValueChange, onChange, onCompositionStart, onCompositionEnd };
    render(<StrictMode>{kind === 'controlled' ? <Kept aria-label="Field" {...props} /> : <MaskedInput aria-label="Field" {...props} />}</StrictMode>);
    field().focus();
    act(() => { fireEvent.compositionStart(field()); });
    act(() => { fireEvent.compositionUpdate(field(), { data: '12345678909' }); });
    act(() => edit(field(), '12345678909', 11, 'insertCompositionText'));
    expect(field().value).toBe('12345678909');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect([onCompositionStart.mock.calls.length, onCompositionEnd.mock.calls.length]).toEqual([1, 0]);
    act(() => { fireEvent.compositionEnd(field()); });
    expect(field().value).toBe('123.456.789-09');
    expect(onCompositionEnd).toHaveBeenCalledTimes(1);
    // Some browsers send the native input after compositionend with the text already formatted.
    act(() => edit(field(), '123.456.789-09', 11, 'insertText'));
    expect([field().value, onChange.mock.calls.length, onValueChange.mock.calls.length]).toEqual(['123.456.789-09', 1, 1]);
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('12345678909', '123.456.789-09');
    await later();
    expect([onChange.mock.calls.length, onValueChange.mock.calls.length]).toEqual([1, 1]);
    // The next input with another text is a real change.
    act(() => edit(field(), '123.456.789-0', 13, 'insertText'));
    expect([field().value, onChange.mock.calls.length, onValueChange.mock.calls.length]).toEqual(['123.456.789-0', 2, 2]);
  });

  it('emits once from the timer when no native input follows compositionend', async () => {
    const onValueChange = vi.fn();
    const onChange = vi.fn();
    const props = { mask: 'cpf' as const, onValueChange, onChange };
    render(<StrictMode>{kind === 'controlled' ? <Kept aria-label="Field" {...props} /> : <MaskedInput aria-label="Field" {...props} />}</StrictMode>);
    field().focus();
    act(() => { fireEvent.compositionStart(field()); });
    act(() => { fireEvent.compositionUpdate(field(), { data: '12345678909' }); });
    act(() => edit(field(), '12345678909', 11, 'insertCompositionText'));
    act(() => { fireEvent.compositionEnd(field()); });
    expect(field().value).toBe('123.456.789-09');
    expect(onValueChange).not.toHaveBeenCalled();
    await later();
    expect([field().value, onChange.mock.calls.length, onValueChange.mock.calls.length]).toEqual(['123.456.789-09', 1, 1]);
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('12345678909', '123.456.789-09');
    act(() => edit(field(), '123.456.789-09', 11, 'insertText'));
    expect([onChange.mock.calls.length, onValueChange.mock.calls.length]).toEqual([1, 1]);
  });

  it('does not emit or rewrite the field when a composition ends without a change', () => {
    const onChange = vi.fn();
    const onValueChange = vi.fn();
    const onCompositionEnd = vi.fn();
    mount({ mask: 'cpf', initial: '12345678909', onChange, onValueChange, onCompositionEnd });
    expect(field().value).toBe('123.456.789-09');
    act(() => { fireEvent.compositionStart(field()); });
    act(() => { fireEvent.compositionEnd(field()); });
    expect([field().value, onCompositionEnd.mock.calls.length]).toEqual(['123.456.789-09', 1]);
    expect([onChange.mock.calls.length, onValueChange.mock.calls.length]).toEqual([0, 0]);
    act(() => { fireEvent.compositionEnd(field()); });
    expect([field().value, onCompositionEnd.mock.calls.length]).toEqual(['123.456.789-09', 2]);
    expect([onChange.mock.calls.length, onValueChange.mock.calls.length]).toEqual([0, 0]);
    act(() => { fireEvent.compositionStart(field()); });
    act(() => { fireEvent.compositionUpdate(field(), { data: '1234567890' }); });
    act(() => edit(field(), '1234567890', 10, 'insertCompositionText'));
    // The browser puts the old text back when the composition is cancelled.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field(), '123.456.789-09');
    act(() => { fireEvent.compositionEnd(field()); });
    expect([field().value, onCompositionEnd.mock.calls.length]).toEqual(['123.456.789-09', 3]);
    expect([onChange.mock.calls.length, onValueChange.mock.calls.length]).toEqual([0, 0]);
    // The native input with the old formatted text is not a change either.
    act(() => edit(field(), '123.456.789-09', 11, 'insertText'));
    expect([field().value, onChange.mock.calls.length, onValueChange.mock.calls.length]).toEqual(['123.456.789-09', 0, 0]);
    // Same digits without the punctuation: the old text goes back and nothing is reported.
    act(() => { fireEvent.compositionStart(field()); });
    act(() => edit(field(), '12345678909', 11, 'insertCompositionText'));
    act(() => { fireEvent.compositionEnd(field()); });
    expect([field().value, onCompositionEnd.mock.calls.length]).toEqual(['123.456.789-09', 4]);
    expect([onChange.mock.calls.length, onValueChange.mock.calls.length]).toEqual([0, 0]);
    act(() => edit(field(), '123.456.789-09', 11, 'insertText'));
    expect([field().value, onChange.mock.calls.length, onValueChange.mock.calls.length]).toEqual(['123.456.789-09', 0, 0]);
  });
});

describe('MaskedInput', () => {
  it('shows a new value from the application, formatted or not', () => {
    const { rerender } = render(<MaskedInput aria-label="Field" mask="cpf" value="12345678909" />);
    expect(field().value).toBe('123.456.789-09');
    rerender(<MaskedInput aria-label="Field" mask="cpf" value="111.222.333-44" />);
    expect(field().value).toBe('111.222.333-44');
    rerender(<MaskedInput aria-label="Field" mask="cpf" value="" />);
    expect(field().value).toBe('');
  });

  it('goes back to the value of an application that refuses the change', () => {
    render(<Kept mask="cep" initial="01310100" refuse />);
    act(() => edit(field(), '01310-10', 8, 'deleteContentBackward'));
    expect(field().value).toBe('01310-100');
  });

  it('knows a deletion in a browser that does not name the edit', () => {
    render(<Kept mask="currency" initial="1" />);
    act(() => edit(field(), '0,0', 3, ''));
    expect(field().value).toBe('');
  });

  it('gives the phone its keyboard and autofill, lets the application decide, and passes the rest on', () => {
    const ref = createRef<HTMLInputElement>();
    const onChange = vi.fn();
    render(<MaskedInput ref={ref} aria-label="Field" mask="phone" autoComplete="off" className="input-lg" aria-invalid onChange={(event) => onChange(event.target.value)} />);
    expect(ref.current).toBe(field());
    expect(field().className).toBe('input input-lg');
    expect(Object.fromEntries(['type', 'inputmode', 'autocomplete', 'aria-invalid'].map((name) => [name, field().getAttribute(name)]))).toEqual({ type: 'tel', inputmode: 'tel', autocomplete: 'off', 'aria-invalid': 'true' });
    act(() => type(field(), '119'));
    expect(onChange).toHaveBeenLastCalledWith('(11) 9');
  });

  it('keeps the controlled text on a form reset', async () => {
    function Page() {
      const [value, setValue] = useState('12345678909');
      return <form><output>{value}</output><MaskedInput aria-label="Field" mask="cpf" value={value} onValueChange={setValue} /></form>;
    }
    const { container } = render(<StrictMode><Page /></StrictMode>);
    const form = container.querySelector('form') as HTMLFormElement;
    const state = () => [field().value, container.querySelector('output')?.textContent];
    act(() => edit(field(), '1234567890', 10, 'deleteContentBackward'));
    expect(state()).toEqual(['123.456.789-0', '1234567890']);
    const stop = (event: Event) => event.preventDefault();
    form.addEventListener('reset', stop);
    field().defaultValue = '';
    await act(async () => { form.reset(); await new Promise((resolve) => setTimeout(resolve, 5)); });
    expect(state()).toEqual(['123.456.789-0', '1234567890']);
    form.removeEventListener('reset', stop);
    field().defaultValue = '';
    await act(async () => { form.reset(); await new Promise((resolve) => setTimeout(resolve, 5)); });
    expect(state()).toEqual(['123.456.789-0', '1234567890']);
  });

  it('keeps a short composition whose text is already formatted, and skips the caret when unfocused', async () => {
    const onValueChange = vi.fn();
    render(<MaskedInput aria-label="Field" mask="cpf" onValueChange={onValueChange} />);
    const input = field();
    act(() => { input.focus(); fireEvent.compositionStart(input); });
    act(() => edit(input, '1', 1, 'insertCompositionText'));
    expect(input.value).toBe('1');
    expect(onValueChange).not.toHaveBeenCalled();
    act(() => { input.blur(); fireEvent.compositionEnd(input); });
    expect(input.value).toBe('1');
    expect(onValueChange).not.toHaveBeenCalled();
    await later();
    expect(input.value).toBe('1');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('1', '1');
  });

  it('emits once when a controlled refusal or transform is followed by a native input', async () => {
    for (const transform of [false, true]) {
      const onChange = vi.fn();
      const onValueChange = vi.fn();
      function Page() {
        const [value, setValue] = useState('12345678909');
        return <MaskedInput aria-label="Field" mask="cpf" value={value} onChange={(event) => onChange(event.currentTarget.value)} onValueChange={(next, formatted) => { onValueChange(next, formatted); if (transform) setValue(''); }} />;
      }
      const { unmount } = render(<StrictMode><Page /></StrictMode>);
      const input = field();
      act(() => { input.focus(); fireEvent.compositionStart(input); });
      act(() => { fireEvent.compositionUpdate(input, { data: '1234567890' }); });
      act(() => edit(input, '1234567890', 10, 'insertCompositionText'));
      act(() => { fireEvent.compositionEnd(input); });
      act(() => edit(input, '123.456.789-0', 13, 'insertText'));
      await later();
      expect(input.value).toBe(transform ? '' : '123.456.789-09');
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onValueChange).toHaveBeenCalledExactlyOnceWith('1234567890', '123.456.789-0');
      unmount();
    }
  });

  it('emits once when a controlled refusal or transform happens before a late native input', async () => {
    for (const transform of [false, true]) {
      const onChange = vi.fn();
      const onValueChange = vi.fn();
      function Page() {
        const [value, setValue] = useState('12345678909');
        return <MaskedInput aria-label="Field" mask="cpf" value={value} onChange={(event) => onChange(event.currentTarget.value)} onValueChange={(next, formatted) => { onValueChange(next, formatted); if (transform) setValue(''); }} />;
      }
      const { unmount } = render(<StrictMode><Page /></StrictMode>);
      const input = field();
      act(() => { input.focus(); fireEvent.compositionStart(input); });
      act(() => { fireEvent.compositionUpdate(input, { data: '1234567890' }); });
      act(() => edit(input, '1234567890', 10, 'insertCompositionText'));
      act(() => { fireEvent.compositionEnd(input); });
      await later();
      expect(input.value).toBe(transform ? '' : '123.456.789-09');
      expect(onValueChange).toHaveBeenCalledExactlyOnceWith('1234567890', '123.456.789-0');
      act(() => edit(input, input.value, input.value.length, 'insertText'));
      await later();
      expect(input.value).toBe(transform ? '' : '123.456.789-09');
      expect([onChange.mock.calls.length, onValueChange.mock.calls.length]).toEqual([1, 1]);
      unmount();
    }
  });

  it('emits a paste of the same text after the application clears the value', async () => {
    const onChange = vi.fn();
    const onValueChange = vi.fn();
    function Page() {
      const [value, setValue] = useState('');
      return <><button type="button" onClick={() => setValue('')}>clear</button><MaskedInput aria-label="Field" mask="cpf" value={value} onChange={(event) => onChange(event.currentTarget.value)} onValueChange={(next, formatted) => { onValueChange(next, formatted); setValue(next); }} /></>;
    }
    render(<StrictMode><Page /></StrictMode>);
    const input = field();
    act(() => { input.focus(); fireEvent.compositionStart(input); });
    act(() => { fireEvent.compositionUpdate(input, { data: '12345678909' }); });
    act(() => edit(input, '12345678909', 11, 'insertCompositionText'));
    act(() => { fireEvent.compositionEnd(input); });
    await later();
    expect([input.value, onValueChange.mock.calls.length, onChange.mock.calls.length]).toEqual(['123.456.789-09', 1, 1]);
    fireEvent.click(screen.getByRole('button', { name: 'clear' }));
    expect(input.value).toBe('');
    act(() => edit(input, '123.456.789-09', 11, 'insertFromPaste'));
    expect(input.value).toBe('123.456.789-09');
    expect([onValueChange.mock.calls.length, onChange.mock.calls.length]).toEqual([2, 2]);
    expect(onValueChange).toHaveBeenLastCalledWith('12345678909', '123.456.789-09');
  });

  it('cancels a pending composition commit on a reset, and leaves no native input event', async () => {
    const onChange = vi.fn();
    const onValueChange = vi.fn();
    function Page() {
      const [value, setValue] = useState('12345678909');
      return <form><output>{value}</output><MaskedInput aria-label="Field" mask="cpf" value={value} onChange={(event) => onChange(event.currentTarget.value)} onValueChange={(next, formatted) => { onValueChange(next, formatted); setValue(next); }} /></form>;
    }
    const { container } = render(<StrictMode><Page /></StrictMode>);
    const form = container.querySelector('form') as HTMLFormElement;
    const input = field();
    act(() => { input.focus(); fireEvent.compositionStart(input); });
    act(() => { fireEvent.compositionUpdate(input, { data: '1234567890' }); });
    act(() => edit(input, '1234567890', 10, 'insertCompositionText'));
    act(() => { fireEvent.compositionEnd(input); });
    const inputs = vi.fn();
    document.addEventListener('input', inputs, true);
    try {
      act(() => { form.reset(); });
      await later();
      expect(input.value).toBe('123.456.789-09');
      expect(container.querySelector('output')?.textContent).toBe('12345678909');
      expect([onChange.mock.calls.length, onValueChange.mock.calls.length, inputs.mock.calls.length]).toEqual([0, 0, 0]);
    } finally {
      document.removeEventListener('input', inputs, true);
    }
  });

  it('cancels a pending composition commit timer on unmount', () => {
    vi.useFakeTimers();
    try {
      const onChange = vi.fn();
      const onValueChange = vi.fn();
      const { unmount } = render(<MaskedInput aria-label="Field" mask="cpf" value="12345678909" onChange={(event) => onChange(event.currentTarget.value)} onValueChange={onValueChange} />);
      const input = field();
      const before = vi.getTimerCount();
      act(() => { input.focus(); fireEvent.compositionStart(input); });
      act(() => edit(input, '1234567890', 10, 'insertCompositionText'));
      act(() => { fireEvent.compositionEnd(input); });
      const pending = vi.getTimerCount();
      expect(pending).toBeGreaterThan(before);
      unmount();
      expect(vi.getTimerCount()).toBe(pending - 1);
      act(() => { vi.runAllTimers(); });
      expect([onChange.mock.calls.length, onValueChange.mock.calls.length]).toEqual([0, 0]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps a pending composition commit when the reset is prevented', async () => {
    const onChange = vi.fn();
    const onValueChange = vi.fn();
    function Page() {
      const [value, setValue] = useState('12345678909');
      return <form><output>{value}</output><MaskedInput aria-label="Field" mask="cpf" value={value} onChange={(event) => onChange(event.currentTarget.value)} onValueChange={(next, formatted) => { onValueChange(next, formatted); setValue(next); }} /></form>;
    }
    const { container } = render(<StrictMode><Page /></StrictMode>);
    const form = container.querySelector('form') as HTMLFormElement;
    const input = field();
    const stop = (event: Event) => event.preventDefault();
    form.addEventListener('reset', stop);
    act(() => { input.focus(); fireEvent.compositionStart(input); });
    act(() => { fireEvent.compositionUpdate(input, { data: '1234567890' }); });
    act(() => edit(input, '1234567890', 10, 'insertCompositionText'));
    act(() => { fireEvent.compositionEnd(input); });
    act(() => { form.reset(); });
    await later();
    expect(input.value).toBe('123.456.789-0');
    expect(container.querySelector('output')?.textContent).toBe('1234567890');
    expect([onChange.mock.calls.length, onValueChange.mock.calls.length]).toEqual([1, 1]);
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('1234567890', '123.456.789-0');
    form.removeEventListener('reset', stop);
  });

  it('ends a composition without formatting when the field is disabled or read-only meanwhile', () => {
    for (const props of [{ disabled: true }, { readOnly: true }] as const) {
      const onCompositionEnd = vi.fn();
      const onValueChange = vi.fn();
      const view = (extra: { disabled?: boolean; readOnly?: boolean }) => <MaskedInput aria-label="Field" mask="cpf" onCompositionEnd={onCompositionEnd} onValueChange={onValueChange} {...extra} />;
      const { rerender, unmount } = render(view({}));
      const input = field();
      act(() => { input.focus(); fireEvent.compositionStart(input); });
      act(() => edit(input, '12345678909', 11, 'insertCompositionText'));
      rerender(view(props));
      act(() => { fireEvent.compositionEnd(input); });
      expect([input.value, onCompositionEnd.mock.calls.length, onValueChange.mock.calls.length]).toEqual(['12345678909', 1, 0]);
      unmount();
    }
    const onCompositionEnd = vi.fn();
    const onValueChange = vi.fn();
    const view = (disabled: boolean) => <MaskedInput aria-label="Field" mask="cpf" value="12345678909" disabled={disabled} onCompositionEnd={onCompositionEnd} onValueChange={onValueChange} />;
    const { rerender, unmount } = render(view(false));
    const input = field();
    act(() => { input.focus(); fireEvent.compositionStart(input); });
    act(() => edit(input, '1234567890', 10, 'insertCompositionText'));
    rerender(view(true));
    act(() => { fireEvent.compositionEnd(input); });
    expect([input.value, onCompositionEnd.mock.calls.length, onValueChange.mock.calls.length]).toEqual(['123.456.789-09', 1, 0]);
    unmount();
  });

  it('drops a pending composition commit when the controlled value changes', async () => {
    const onValueChange = vi.fn();
    const view = (value: string) => <MaskedInput aria-label="Field" mask="cpf" value={value} onValueChange={onValueChange} />;
    const { rerender, unmount } = render(view('12345678909'));
    const input = field();
    act(() => { input.focus(); fireEvent.compositionStart(input); });
    act(() => edit(input, '1234567890', 10, 'insertCompositionText'));
    act(() => { fireEvent.compositionEnd(input); });
    rerender(view(''));
    await later();
    expect([input.value, onValueChange.mock.calls.length]).toEqual(['', 0]);
    act(() => edit(input, '123.456.789-09', 11, 'insertFromPaste'));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('12345678909', '123.456.789-09');
    unmount();
  });

  it('puts the formatted value back when the text changes outside its events', () => {
    const view = (value: string) => <MaskedInput aria-label="Field" mask="cpf" value={value} ref={(element) => { if (element) element.value = '123'; }} />;
    const { rerender } = render(view('12345678909'));
    expect(field().value).toBe('123.456.789-09');
    rerender(view('1234567890'));
    expect(field().value).toBe('123.456.789-0');
  });

  it('formats when the field type has no caret position', async () => {
    const onValueChange = vi.fn();
    render(<MaskedInput aria-label="Field" type="email" mask="cpf" onValueChange={onValueChange} />);
    const input = field();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, '12345678909');
    act(() => { input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' })); });
    expect([input.value, input.selectionStart, onValueChange.mock.calls.at(-1)]).toEqual(['123.456.789-09', null, ['12345678909', '123.456.789-09']]);
    act(() => { fireEvent.compositionStart(input); fireEvent.compositionUpdate(input, { data: '1234567890' }); });
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, '1234567890');
    act(() => { input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertCompositionText' })); });
    act(() => { fireEvent.compositionEnd(input); });
    await later();
    expect([input.value, onValueChange.mock.calls.at(-1)]).toEqual(['123.456.789-0', ['1234567890', '123.456.789-0']]);
  });

  it('returns an uncontrolled field to its default on a form reset', async () => {
    render(<StrictMode><form><MaskedInput aria-label="Field" mask="cpf" defaultValue="12345678909" /><MaskedInput aria-label="Empty" mask="cpf" /></form></StrictMode>);
    const form = document.querySelector('form') as HTMLFormElement;
    act(() => edit(field(), '1234567890', 10, 'deleteContentBackward'));
    expect(field().value).toBe('123.456.789-0');
    await act(async () => { form.reset(); await new Promise((resolve) => setTimeout(resolve, 5)); });
    expect([field().value, screen.getByLabelText<HTMLInputElement>('Empty').value]).toEqual(['123.456.789-09', '']);
  });

  it('leaves the field alone when another form is reset', async () => {
    render(<StrictMode><form><MaskedInput aria-label="Field" mask="cpf" defaultValue="12345678909" /></form><form /></StrictMode>);
    const other = document.querySelectorAll('form')[1] as HTMLFormElement;
    act(() => edit(field(), '1234567890', 10, 'deleteContentBackward'));
    expect(field().value).toBe('123.456.789-0');
    await act(async () => { other.reset(); await new Promise((resolve) => setTimeout(resolve, 5)); });
    expect(field().value).toBe('123.456.789-0');
  });

  it('does not restore a field removed before the reset task runs', async () => {
    const { container, unmount } = render(<form><MaskedInput aria-label="Field" mask="cpf" value="12345678909" /></form>);
    const form = container.querySelector('form') as HTMLFormElement;
    form.reset();
    unmount();
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 5)); });
    expect(container.innerHTML).toBe('');
  });

  it('calls a ref of the application only when the element comes and goes', () => {
    const ref = vi.fn();
    const { rerender, unmount } = render(<MaskedInput ref={ref} aria-label="Field" mask="cep" value="1" />);
    rerender(<MaskedInput ref={ref} aria-label="Field" mask="cep" value="2" />);
    expect(ref).toHaveBeenCalledTimes(1);
    unmount();
    expect(ref).toHaveBeenLastCalledWith(null);
  });
});
