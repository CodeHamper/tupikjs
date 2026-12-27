import { act, render, screen, waitFor } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { formErrorsFrom, loadTupikUi, useFormErrors, type FormErrorsControls } from '../src/index.js';

let controls: FormErrorsControls;
function Form() {
  const form = useRef<HTMLFormElement>(null);
  controls = useFormErrors(form);
  return (
    <form ref={form} aria-label="signup">
      <input name="email" aria-label="email" />
      <p data-error-for="email" />
      <input name="name" aria-label="name" />
    </form>
  );
}

const forget = () => {
  Reflect.deleteProperty(window, 'TupikUI');
  Reflect.deleteProperty(globalThis, Symbol.for('@tupik/ui-react.loads'));
};
afterEach(forget);

describe('useFormErrors', () => {
  it('hands the form and every accepted format to window.TupikUI', () => {
    const api = { setErrors: vi.fn(), clearErrors: vi.fn() };
    Object.assign(window, { TupikUI: api });
    const view = render(<Form />);
    const form = screen.getByRole('form');
    const formats = [{ email: 'Taken', name: ['Short', 'Odd'], other: null }, new Map([['email', 'Taken']]), [['email', ['Taken']]] as [string, string[]][], null];
    for (const errors of formats) controls.setErrors(errors);
    expect(api.setErrors.mock.calls).toEqual(formats.map((errors) => [form, errors]));
    controls.clearErrors();
    expect(api.clearErrors).toHaveBeenCalledExactlyOnceWith(form);
    const same = controls;
    view.rerender(<Form />);
    expect(controls).toBe(same);
  });

  it('drops what waits for the script when a newer call or the end of the component comes first', async () => {
    const api = { setErrors: vi.fn(), clearErrors: vi.fn() };
    let arrive = (): void => undefined;
    const pending = new Promise<void>((resolve) => (arrive = resolve));
    Object.assign(globalThis, { [Symbol.for('@tupik/ui-react.loads')]: { base: pending } });
    const view = render(<Form />);
    const form = screen.getByRole('form');
    controls.setErrors({ email: 'Old' });
    controls.setErrors({ email: 'New' });
    const { setErrors, clearErrors } = controls;
    await act(async () => {
      Object.assign(window, { TupikUI: api });
      arrive();
      await loadTupikUi();
    });
    expect(api.setErrors.mock.calls).toEqual([[form, { email: 'New' }]]);

    Reflect.deleteProperty(window, 'TupikUI');
    setErrors({ email: 'Cleared' });
    clearErrors();
    setErrors({ email: 'Gone' });
    view.unmount();
    Object.assign(window, { TupikUI: api });
    await act(() => loadTupikUi());
    expect(api.setErrors).toHaveBeenCalledTimes(1);
  });

  it('marks and clears the fields with the real script, over re-renders', async () => {
    const view = render(<Form />);
    const email = screen.getByLabelText('email');
    controls.setErrors(formErrorsFrom({ errors: { email: ['Taken'], name: 'Too short' } }));
    await waitFor(() => expect(email.getAttribute('aria-invalid')).toBe('true'));
    expect(document.activeElement).toBe(email);
    view.rerender(<Form />);
    expect(screen.getByText('Taken').getAttribute('data-error-for')).toBe('email');
    expect(screen.getByText('Too short')).toBeTruthy();
    controls.clearErrors();
    expect(email.hasAttribute('aria-invalid')).toBe(false);
    expect(screen.queryByText('Too short')).toBeNull();
    view.unmount();
  });
});

describe('formErrorsFrom', () => {
  it.each([
    ['messages by field', { errors: { email: 'Taken', name: ['Short', 'Odd'], empty: [], none: '', bad: 3 } }, { email: ['Taken'], name: ['Short', 'Odd'] }],
    ['the issues of a Tupik route', { code: 'VALIDATION_ERROR', errors: [{ pointer: '/body/address/zip~1code', message: 'Bad' }, { pointer: '/body', message: 'Whole' }] }, { 'address.zip/code': ['Bad'], '': ['Whole'] }],
    ['a pointer outside the four inputs', { errors: [{ pointer: '/email', message: 'Bad' }] }, { email: ['Bad'] }],
    ['issues with a path', { errors: [{ path: ['items', 0, { key: 'sku' }], message: 'A' }, { path: 'email', message: 'B' }, { path: 'email', message: 'C' }] }, { 'items.0.sku': ['A'], email: ['B', 'C'] }],
    ['issues with field or name', { errors: [{ field: 'a', message: 'A' }, { name: 'b', message: 'B' }, { message: 'C' }, 'text'] }, { a: ['A'], b: ['B'], '': ['C'] }],
  ])('reads %s', (_name, body, expected) => {
    expect(formErrorsFrom(body)).toEqual(expected);
  });

  it.each([null, 'text', [], {}, { errors: null }, { errors: [] }, { errors: {} }, { errors: 'no' }])('answers null for %j', (body) => {
    expect(formErrorsFrom(body)).toBeNull();
  });
});
