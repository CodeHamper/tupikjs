import { act, render, renderHook } from '@testing-library/react';
import { StrictMode, useRef } from 'react';
import { expect, expectTypeOf, it, vi } from 'vitest';
import { useTupikEvent, type ToastDetail } from '../src/index.js';

const send = (target: EventTarget, name: string, detail: unknown) => act(() => void target.dispatchEvent(new CustomEvent(name, { bubbles: true, detail })));

it('calls the newest handler, subscribes once and leaves with the component', () => {
  const add = vi.spyOn(document, 'addEventListener');
  const remove = vi.spyOn(document, 'removeEventListener');
  const count = (spy: typeof add | typeof remove) => spy.mock.calls.filter(([name]) => name === 'tk:toast').length;
  const first = vi.fn();
  const second = vi.fn();
  const { rerender, unmount } = renderHook(({ handler }: { handler: (detail: ToastDetail) => void }) => useTupikEvent('tk:toast', handler), { initialProps: { handler: first } });
  rerender({ handler: second });
  expect(count(add)).toBe(1);
  send(document, 'tk:toast', { message: 'Hi' });
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledExactlyOnceWith({ message: 'Hi' }, expect.any(CustomEvent));
  unmount();
  expect(count(remove)).toBe(1);
  send(document, 'tk:toast', { message: 'Late' });
  expect(second).toHaveBeenCalledTimes(1);
});

it('hears an event once under StrictMode, and only from inside the target', () => {
  const inside = vi.fn();
  const Code = ({ shown }: { shown: boolean }) => {
    const box = useRef<HTMLDivElement>(null);
    useTupikEvent('tk:otp-complete', (detail) => {
      expectTypeOf(detail).toEqualTypeOf<{ readonly value: string }>();
      inside(detail.value);
    }, { target: box });
    return <>{shown && <div ref={box}><input aria-label="in" /></div>}<input aria-label="out" /></>;
  };
  const view = render(<StrictMode><Code shown={false} /></StrictMode>);
  send(view.getByLabelText('out'), 'tk:otp-complete', { value: '0' });
  // The target may come later than the listener.
  view.rerender(<StrictMode><Code shown /></StrictMode>);
  send(view.getByLabelText('out'), 'tk:otp-complete', { value: '1' });
  send(view.getByLabelText('in'), 'tk:otp-complete', { value: '2' });
  expect(inside.mock.calls).toEqual([['2']]);
});
