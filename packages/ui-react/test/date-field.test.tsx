import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef, StrictMode, useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DateField, loadTupikUi, type DateFieldProps } from '../src/index.js';
import { addMonths, monthGrid } from '../src/dates.js';
import { key } from './browser.js';

beforeAll(async () => void (await loadTupikUi()));
beforeEach(() => void vi.useFakeTimers({ now: new Date('2026-12-28T12:00:00'), toFake: ['Date'] }));
afterEach(() => void vi.useRealTimers());

const field = () => screen.getByLabelText<HTMLInputElement>('Due date');
const button = () => screen.getByRole('button', { name: 'Choose date: Due date' });
const panel = () => document.querySelector<HTMLElement>('.calendar') as HTMLElement;
const isOpen = () => {
  const open = button().getAttribute('aria-expanded') === 'true';
  expect(panel().hasAttribute('data-shown')).toBe(open);
  return open;
};
const day = (iso: string) => document.querySelector<HTMLElement>(`[data-date="${iso}"]`) as HTMLElement;
const at = () => (document.activeElement as HTMLElement).dataset['date'];
const later = () => act(() => new Promise((resolve) => setTimeout(resolve, 5)));
const mount = (props: Partial<DateFieldProps> = {}) => render(<StrictMode><label htmlFor="due">Due date</label><DateField id="due" name="due" {...props} /></StrictMode>);

describe('DateField', () => {
  it('opens the calendar on the date of the field, and writes the chosen day', async () => {
    const onValueChange = vi.fn();
    const onChange = vi.fn();
    mount({ defaultValue: '2026-03-10', onValueChange, onChange, lang: 'en' });
    expect([field().type, field().value, isOpen()]).toEqual(['date', '2026-03-10', false]);
    fireEvent.click(button());
    expect(isOpen()).toBe(true);
    expect(at()).toBe('2026-03-10');
    expect(day('2026-03-10').closest('td')?.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('dialog', { name: 'Choose date: Due date' })).toBe(panel());
    expect(screen.getByRole('grid', { name: 'March 2026' })).toBeTruthy();
    expect(day('2026-03-11').getAttribute('aria-label')).toBe('Wednesday, March 11, 2026');
    fireEvent.click(day('2026-03-11'));
    expect(field().value).toBe('2026-03-11');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('2026-03-11');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(button());
    await later();
    fireEvent.click(button());
    fireEvent.click(day('2026-03-11'));
    expect(onValueChange).toHaveBeenCalledTimes(1);
  });

  it('starts on today, and moves by day, week, month and year', () => {
    mount({ weekStart: 1 });
    fireEvent.click(button());
    expect(at()).toBe('2026-12-28');
    expect(day('2026-12-28').getAttribute('aria-current')).toBe('date');
    const steps: [string, KeyboardEventInit, string][] = [
      ['ArrowRight', {}, '2026-12-29'], ['ArrowLeft', {}, '2026-12-28'], ['ArrowUp', {}, '2026-12-21'], ['ArrowDown', {}, '2026-12-28'],
      ['End', {}, '2027-01-03'], ['Home', {}, '2026-12-28'], ['PageDown', {}, '2027-01-28'], ['PageUp', {}, '2026-12-28'],
      ['PageDown', { shiftKey: true }, '2027-12-28'], ['PageUp', { shiftKey: true }, '2026-12-28'],
    ];
    for (const [name, init, iso] of steps) {
      expect(key(name, init), name).toBe(false);
      expect(at(), name).toBe(iso);
      expect(document.querySelectorAll('.calendar-day[tabindex="0"]')).toHaveLength(1);
    }
    expect(key('a')).toBe(true);
    expect(document.querySelector('th')?.getAttribute('abbr')).toBe('Monday');
  });

  it('keeps Tab inside, and the month buttons keep the focus', () => {
    mount({ defaultValue: '2026-03-31', lang: 'en' });
    fireEvent.click(button());
    const next = screen.getByLabelText('Next month');
    key('Tab', { shiftKey: true });
    expect(document.activeElement).toBe(next);
    fireEvent.click(next);
    expect(screen.getByRole('grid', { name: 'April 2026' })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByLabelText('Next month'));
    key('Tab');
    expect(at()).toBe('2026-04-30');
    key('Tab');
    expect(document.activeElement).toBe(screen.getByLabelText('Previous month'));
    fireEvent.click(screen.getByLabelText('Previous month'));
    expect(screen.getByRole('grid', { name: 'March 2026' })).toBeTruthy();
    key('Tab', { shiftKey: true });
    expect(at()).toBe('2026-03-30');
  });

  it('keeps blocked days out, in the calendar and typed by hand', () => {
    const { rerender } = mount({ defaultValue: '2026-12-15', min: '2026-12-10', max: '2026-12-28', disabledDays: [0, 6], disabledDates: ['2026-12-25'] });
    fireEvent.click(button());
    for (const iso of ['2026-12-09', '2026-12-20', '2026-12-25', '2026-12-29']) expect(day(iso).getAttribute('aria-disabled'), iso).toBe('true');
    expect(day('2026-12-24').hasAttribute('aria-disabled')).toBe(false);
    fireEvent.click(day('2026-12-25'));
    expect([field().value, isOpen()]).toEqual(['2026-12-15', true]);
    key('PageDown');
    expect(at()).toBe('2026-12-28');
    fireEvent.change(field(), { target: { value: '2026-12-25' } });
    expect(field().validationMessage).toBe('This date is not available.');
    fireEvent.change(field(), { target: { value: '2026-12-24' } });
    expect(field().validity.customError).toBe(false);
    // A rule that changes counts for the date that is there.
    rerender(<StrictMode><label htmlFor="due">Due date</label><DateField id="due" disabledDates={['2026-12-24']} labels={{ unavailable: 'Indisponível' }} /></StrictMode>);
    expect(field().validationMessage).toBe('Indisponível');
  });

  it('leaves the focus on the month buttons after an arrow that could not move', () => {
    mount({ defaultValue: '2026-12-28', max: '2026-12-28' });
    fireEvent.click(button());
    key('ArrowRight');
    expect(at()).toBe('2026-12-28');
    const previous = screen.getByLabelText('Previous month');
    act(() => previous.focus());
    fireEvent.click(previous);
    expect(day('2026-11-28').tabIndex).toBe(0);
    expect(document.activeElement).toBe(previous);
  });

  it('puts the date back when the application refuses it', () => {
    const onValueChange = vi.fn();
    mount({ value: '2026-03-10', onValueChange });
    fireEvent.click(button());
    fireEvent.click(day('2026-03-11'));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('2026-03-11');
    expect(field().value).toBe('2026-03-10');
  });

  it('closes with a press outside and on the button, without opening again', async () => {
    mount();
    fireEvent.click(button());
    await later();
    act(() => panel().hidePopover()); // Esc or a press outside: the browser does it
    await later();
    expect(isOpen()).toBe(false);
    fireEvent.click(button());
    await later();
    fireEvent.pointerDown(button());
    act(() => panel().hidePopover());
    await later();
    fireEvent.click(button());
    expect(isOpen()).toBe(false);
    fireEvent.click(button());
    expect(isOpen()).toBe(true);
    fireEvent.click(button());
    expect(isOpen()).toBe(false);
  });

  it('returns the focus to the button when the panel closes from inside', async () => {
    mount({ defaultValue: '2026-03-10', lang: 'en' });
    fireEvent.click(button());
    expect(at()).toBe('2026-03-10');
    key('Escape');
    expect([isOpen(), document.activeElement]).toEqual([false, button()]);
    fireEvent.click(button());
    await later();
    act(() => panel().hidePopover());
    await later();
    expect([isOpen(), document.activeElement]).toEqual([false, button()]);
    fireEvent.click(button());
    await later();
    fireEvent.click(button());
    expect([isOpen(), document.activeElement]).toEqual([false, button()]);
  });

  it('keeps the controlled date on a form reset, and checks it again', async () => {
    const onValueChange = vi.fn();
    function Page() {
      const [date, setDate] = useState('2026-03-10');
      return <form><output>{date}</output><DateField aria-label="Due date" value={date} onValueChange={(next) => { onValueChange(next); setDate(next); }} disabledDates={['2026-03-11']} /></form>;
    }
    const { container } = render(<StrictMode><Page /></StrictMode>);
    const form = container.querySelector('form') as HTMLFormElement;
    const state = () => [field().value, container.querySelector('output')?.textContent, field().validationMessage];
    fireEvent.change(field(), { target: { value: '2026-03-11' } });
    expect(state()).toEqual(['2026-03-11', '2026-03-11', 'This date is not available.']);
    const stop = (event: Event) => event.preventDefault();
    form.addEventListener('reset', stop);
    field().defaultValue = '';
    await act(async () => { form.reset(); await new Promise((resolve) => setTimeout(resolve, 5)); });
    expect(state()).toEqual(['2026-03-11', '2026-03-11', 'This date is not available.']);
    form.removeEventListener('reset', stop);
    field().defaultValue = '';
    await act(async () => { form.reset(); await new Promise((resolve) => setTimeout(resolve, 5)); });
    expect(state()).toEqual(['2026-03-11', '2026-03-11', 'This date is not available.']);
  });

  it('does not open for a disabled or read-only field', () => {
    const { rerender } = render(<><label htmlFor="due">Due date</label><DateField id="due" readOnly /></>);
    fireEvent.click(button());
    expect(isOpen()).toBe(false);
    rerender(<fieldset disabled><label htmlFor="due">Due date</label><DateField id="due" /></fieldset>);
    fireEvent.click(button());
    expect(isOpen()).toBe(false);
    rerender(<><label htmlFor="due">Due date</label><DateField id="due" disabled /></>);
    expect((button() as HTMLButtonElement).disabled).toBe(true);
  });

  it('works with the state of the application, and speaks its language', () => {
    const ref = createRef<HTMLInputElement>();
    function Page() {
      const [date, setDate] = useState('2026-03-10');
      return <div lang="pt-BR"><p>{date}</p><DateField ref={ref} aria-label="Vencimento" className="w-full" value={date} onValueChange={setDate} labels={{ choose: 'Escolher data', previous: 'Mês anterior', next: 'Próximo mês' }} /></div>;
    }
    render(<Page />);
    expect(ref.current?.className).toBe('input w-full');
    fireEvent.click(screen.getByRole('button', { name: 'Escolher data: Vencimento' }));
    expect(screen.getByRole('grid', { name: 'março de 2026' })).toBeTruthy();
    expect(screen.getByLabelText('Próximo mês')).toBeTruthy();
    fireEvent.click(day('2026-03-20'));
    expect(screen.getByText('2026-03-20')).toBeTruthy();
    expect(ref.current?.value).toBe('2026-03-20');
  });

  it('mirrors the side arrows from right to left, and goes above the field when there is no room below', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: 700, bottom: 740, left: 2 } as DOMRect);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(300);
    render(<div dir="rtl" style={{ direction: 'rtl' }}><DateField aria-label="Due date" defaultValue="2026-03-10" /></div>);
    fireEvent.click(button());
    expect([panel().style.top, panel().style.left]).toEqual(['394px', '8px']);
    key('ArrowLeft');
    expect(at()).toBe('2026-03-11');
  });

  it('is the field of the browser without popovers', () => {
    const show = HTMLElement.prototype.showPopover;
    Reflect.deleteProperty(HTMLElement.prototype, 'showPopover');
    try {
      mount();
      expect(document.querySelector('.date-field')?.children).toHaveLength(1);
    } finally {
      HTMLElement.prototype.showPopover = show;
    }
  });
});

describe('dates', () => {
  it('uses the last day of a shorter month', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-02-29', 12)).toBe('2029-02-28');
  });

  it('covers the whole month, from the first day of the week', () => {
    for (const month of ['2026-02', '2026-08', '2026-12', '2027-05']) for (const start of [0, 1, 6]) {
      const weeks = monthGrid(`${month}-15`, start);
      const days = weeks.flat().filter(Boolean);
      expect(days[0], month).toBe(`${month}-01`);
      expect(days).toHaveLength(new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate());
      for (const week of weeks) expect(week.some(Boolean)).toBe(true);
    }
  });
});
