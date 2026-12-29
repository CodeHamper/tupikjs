import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef, StrictMode, useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MaskedInput, type MaskedInputProps } from '../src/index.js';
import { edit, erase, type } from './browser.js';

const field = () => screen.getByLabelText<HTMLInputElement>('Field');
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

  it('keeps the raw text while an IME composes, and formats once at the end', () => {
    const onValueChange = vi.fn();
    const onChange = vi.fn();
    const onCompositionStart = vi.fn();
    const onCompositionEnd = vi.fn();
    const props = { mask: 'cpf' as const, onValueChange, onChange, onCompositionStart, onCompositionEnd };
    render(<StrictMode>{kind === 'controlled' ? <Kept aria-label="Field" {...props} /> : <MaskedInput aria-label="Field" {...props} />}</StrictMode>);
    field().focus();
    act(() => { fireEvent.compositionStart(field()); });
    act(() => edit(field(), '12345678909', 11, 'insertCompositionText'));
    expect(field().value).toBe('12345678909');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect([onCompositionStart.mock.calls.length, onCompositionEnd.mock.calls.length]).toEqual([1, 0]);
    act(() => { fireEvent.compositionEnd(field()); });
    expect(field().value).toBe('123.456.789-09');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('12345678909', '123.456.789-09');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onCompositionEnd).toHaveBeenCalledTimes(1);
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

  it('calls a ref of the application only when the element comes and goes', () => {
    const ref = vi.fn();
    const { rerender, unmount } = render(<MaskedInput ref={ref} aria-label="Field" mask="cep" value="1" />);
    rerender(<MaskedInput ref={ref} aria-label="Field" mask="cep" value="2" />);
    expect(ref).toHaveBeenCalledTimes(1);
    unmount();
    expect(ref).toHaveBeenLastCalledWith(null);
  });
});
