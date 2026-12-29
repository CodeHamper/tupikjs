import { act } from 'preact/test-utils';
import { render, type ComponentChild } from 'preact';
import { fireEvent, screen } from '@testing-library/dom';
import { useState, type ReactElement } from 'react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { Combobox, ConfirmDialog, DataTable, DateField, MaskedInput, Menu, Modal, Tabs, TupikUiProvider, loadTupikUi, loadTupikUiData, toast, type MaskedInputProps } from '../src/index.js';
import { edit, erase, key, type } from './browser.js';

// The package as a Preact application has it: the bundler answers `react` with `preact/compat`.
vi.mock('react', () => import('preact/compat'));
vi.mock('react/jsx-runtime', () => import('preact/jsx-runtime'));
vi.mock('react/jsx-dev-runtime', () => import('preact/jsx-dev-runtime'));

let root: HTMLElement;
const mount = (view: ReactElement) => {
  root = document.body.appendChild(document.createElement('div'));
  act(() => render(view as unknown as ComponentChild, root)); // the types are the ones of React, the elements the ones of Preact
};
const later = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));
const press = (element: Element) => act(() => void fireEvent.click(element));
const input = (label: string) => screen.getByLabelText<HTMLInputElement>(label);

beforeAll(async () => {
  await loadTupikUi();
  await loadTupikUiData();
});
afterEach(() => {
  act(() => render(null, root));
  root.remove();
});

it('is Preact that renders', () => {
  mount(<Tabs items={[{ value: 'a', label: 'A' }]} />);
  expect(Object.keys(root).some((name) => name.startsWith('__react'))).toBe(false);
  expect('__k' in root).toBe(true);
});

it('Tabs: click, arrows, and a change the application refuses', () => {
  const items = [{ value: 'day', label: 'Day', content: 'One' }, { value: 'week', label: 'Week', content: 'Seven' }];
  const refused = vi.fn();
  mount(<><Tabs items={items} /><Tabs items={items} value="day" onValueChange={refused} aria-label="kept" /></>);
  const [day, week, keptDay, keptWeek] = screen.getAllByRole('tab') as [HTMLElement, HTMLElement, HTMLElement, HTMLElement];
  press(week);
  expect([week.getAttribute('aria-selected'), screen.getAllByRole('tabpanel')[0]?.textContent]).toEqual(['true', 'Seven']);
  week.focus();
  act(() => void key('ArrowRight'));
  expect([document.activeElement, day.getAttribute('aria-selected'), day.tabIndex, week.tabIndex]).toEqual([day, 'true', 0, -1]);
  press(keptWeek);
  expect(refused).toHaveBeenCalledExactlyOnceWith('week');
  expect([keptDay, keptWeek].map((tab) => tab.getAttribute('aria-selected'))).toEqual(['true', 'false']);
});

it('Menu: keyboard, the way back of the focus, and a press outside', () => {
  const remove = vi.fn();
  mount(<><Menu label="Actions" items={[{ label: 'Edit' }, { label: 'Delete', onSelect: remove }]} /><button>outside</button></>);
  const button = screen.getByRole('button', { name: 'Actions' });
  press(button);
  expect(document.activeElement?.textContent).toBe('Edit');
  act(() => void key('ArrowDown'));
  expect(document.activeElement?.textContent).toBe('Delete');
  act(() => void key('Escape'));
  expect([document.activeElement, button.getAttribute('aria-expanded')]).toEqual([button, 'false']);
  press(button);
  press(screen.getByText('Delete'));
  expect(remove).toHaveBeenCalledTimes(1);
  expect(button.getAttribute('aria-expanded')).toBe('false');
  press(button);
  act(() => screen.getByText('outside').focus());
  expect(button.getAttribute('aria-expanded')).toBe('false');
});

it('Combobox: filters, chooses, goes back, and sends the value', () => {
  const options = [{ value: 'rec', label: 'Recife' }, { value: 'sao', label: 'São Paulo' }];
  const onValueChange = vi.fn();
  mount(<form><Combobox aria-label="City" name="city" options={options} onValueChange={onValueChange} /><button type="button">next</button></form>);
  const field = input('City');
  act(() => { field.focus(); edit(field, 'sao'); });
  expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['São Paulo']);
  act(() => void key('ArrowDown'));
  act(() => void key('Enter'));
  expect([field.value, field.getAttribute('aria-expanded')]).toEqual(['São Paulo', 'false']);
  expect(new FormData(root.querySelector('form') as HTMLFormElement).get('city')).toBe('sao');
  act(() => edit(field, 'Rec'));
  act(() => screen.getByText('next').focus());
  expect(field.value).toBe('São Paulo');
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith('sao', options[1]);
});

it('DateField: the calendar writes the date once, controlled or not', async () => {
  const onValueChange = vi.fn();
  function Page() {
    const [date, setDate] = useState('2026-03-10');
    return <><DateField aria-label="Start" lang="en" value={date} onValueChange={(next) => { onValueChange(next); setDate(next); }} /><DateField aria-label="End" defaultValue="2026-04-10" /></>;
  }
  mount(<Page />);
  for (const [label, from, to] of [['Start', '2026-03-10', '2026-03-11'], ['End', '2026-04-10', '2026-04-11']] as const) {
    const button = screen.getByRole('button', { name: `Choose date: ${label}` });
    press(button);
    expect((document.activeElement as HTMLElement).dataset['date']).toBe(from);
    act(() => void key('ArrowRight'));
    press(document.activeElement as Element);
    expect(input(label).value).toBe(to);
    expect([button.getAttribute('aria-expanded'), document.activeElement]).toEqual(['false', button]);
    await later();
  }
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith('2026-03-11');
});

it('DateField: a reset of a controlled form keeps the date of the application, and checks it again', async () => {
  function Page() {
    const [date, setDate] = useState('2026-03-10');
    return <form><output>{date}</output><DateField aria-label="Start" lang="en" value={date} onValueChange={setDate} disabledDates={['2026-03-11']} /></form>;
  }
  mount(<Page />);
  const form = root.querySelector('form') as HTMLFormElement;
  const state = () => [input('Start').value, root.querySelector('output')?.textContent, input('Start').validationMessage];
  act(() => void fireEvent.input(input('Start'), { target: { value: '2026-03-11' } }));
  expect(state()).toEqual(['2026-03-11', '2026-03-11', 'This date is not available.']);
  const stop = (event: Event) => event.preventDefault();
  form.addEventListener('reset', stop);
  await act(async () => { form.reset(); await new Promise<void>((resolve) => setTimeout(resolve, 5)); });
  expect(state()).toEqual(['2026-03-11', '2026-03-11', 'This date is not available.']);
  form.removeEventListener('reset', stop);
  await act(async () => { form.reset(); await new Promise<void>((resolve) => setTimeout(resolve, 5)); });
  expect(state()).toEqual(['2026-03-11', '2026-03-11', 'This date is not available.']);
});

it('Combobox: a reset of the form goes back to the first choice', async () => {
  const options = [{ value: 'rec', label: 'Recife' }, { value: 'sao', label: 'São Paulo' }];
  mount(<form><Combobox aria-label="City" name="city" options={options} defaultValue="rec" /></form>);
  const form = root.querySelector('form') as HTMLFormElement;
  const state = () => [input('City').value, new FormData(form).get('city')];
  // With nothing chosen the state does not change, and the browser empties the field all the same.
  form.reset();
  await later();
  expect(state()).toEqual(['Recife', 'rec']);
  press(input('City'));
  press(screen.getByText('São Paulo'));
  expect(state()).toEqual(['São Paulo', 'sao']);
  form.reset();
  await later();
  expect(state()).toEqual(['Recife', 'rec']);
});

it('DateField: puts a refused date back, from the calendar and typed', () => {
  const refused = vi.fn();
  mount(<DateField aria-label="Start" value="2026-03-10" onValueChange={refused} />);
  press(screen.getByRole('button', { name: 'Choose date: Start' }));
  press(root.querySelector('[data-date="2026-03-11"]') as Element);
  expect(input('Start').value).toBe('2026-03-10');
  act(() => void fireEvent.input(input('Start'), { target: { value: '2026-03-12' } }));
  expect(input('Start').value).toBe('2026-03-10');
  expect(refused.mock.calls).toEqual([['2026-03-11'], ['2026-03-12']]);
});

it('MaskedInput: types, deletes, and puts a refused value back', () => {
  function Kept({ refuse, ...props }: Omit<MaskedInputProps, 'value'> & { refuse?: boolean }) {
    const [value, setValue] = useState('11');
    return <MaskedInput {...props} value={value} onValueChange={(next) => { if (!refuse) setValue(next); }} />;
  }
  mount(<><Kept aria-label="Phone" mask="phone" /><Kept aria-label="Refused" mask="phone" refuse /><MaskedInput aria-label="Amount" mask="currency" defaultValue="5" /></>);
  act(() => { input('Phone').focus(); type(input('Phone'), '98765x4321'); });
  expect([input('Phone').value, input('Phone').selectionStart]).toEqual(['(11) 98765-4321', 15]);
  act(() => { input('Phone').setSelectionRange(6, 6); erase(input('Phone')); });
  expect([input('Phone').value, input('Phone').selectionStart]).toEqual(['(11) 8765-4321', 5]);
  // A character that is not a digit leaves the same state behind: nothing renders, and the field is still right.
  act(() => { input('Refused').focus(); type(input('Refused'), 'x'); });
  expect(input('Refused').value).toBe('(11');
  act(() => type(input('Refused'), '9'));
  expect(input('Refused').value).toBe('(11');
  expect(input('Amount').value).toBe('0,05');
  act(() => { input('Amount').focus(); input('Amount').setSelectionRange(4, 4); erase(input('Amount')); });
  expect(input('Amount').value).toBe('');
});

it('MaskedInput: a reset of a controlled form keeps the text of the application', async () => {
  function Page() {
    const [value, setValue] = useState('12345678909');
    return <form><output>{value}</output><MaskedInput aria-label="Field" mask="cpf" value={value} onValueChange={setValue} /></form>;
  }
  mount(<Page />);
  const form = root.querySelector('form') as HTMLFormElement;
  const state = () => [input('Field').value, root.querySelector('output')?.textContent];
  act(() => edit(input('Field'), '1234567890', 10, 'deleteContentBackward'));
  expect(state()).toEqual(['123.456.789-0', '1234567890']);
  const stop = (event: Event) => event.preventDefault();
  form.addEventListener('reset', stop);
  await act(async () => { form.reset(); await new Promise<void>((resolve) => setTimeout(resolve, 5)); });
  expect(state()).toEqual(['123.456.789-0', '1234567890']);
  form.removeEventListener('reset', stop);
  await act(async () => { form.reset(); await new Promise<void>((resolve) => setTimeout(resolve, 5)); });
  expect(state()).toEqual(['123.456.789-0', '1234567890']);
});

it('MaskedInput: keeps the raw text while an IME composes, and formats once at the end', async () => {
  const onValueChange = vi.fn();
  const onChange = vi.fn();
  const onCompositionStart = vi.fn();
  const onCompositionEnd = vi.fn();
  mount(<MaskedInput aria-label="Field" mask="cpf" onValueChange={onValueChange} onChange={onChange} onCompositionStart={onCompositionStart} onCompositionEnd={onCompositionEnd} />);
  const field = input('Field');
  act(() => { field.focus(); fireEvent.compositionStart(field); });
  act(() => void fireEvent.compositionUpdate(field, { data: '12345678909' }));
  act(() => edit(field, '12345678909', 11, 'insertCompositionText'));
  expect(field.value).toBe('12345678909');
  expect(onValueChange).not.toHaveBeenCalled();
  expect(onChange).not.toHaveBeenCalled();
  expect([onCompositionStart.mock.calls.length, onCompositionEnd.mock.calls.length]).toEqual([1, 0]);
  act(() => void fireEvent.compositionEnd(field));
  expect(field.value).toBe('123.456.789-09');
  expect(onValueChange).not.toHaveBeenCalled();
  expect(onCompositionEnd).toHaveBeenCalledTimes(1);
  await later();
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith('12345678909', '123.456.789-09');
  expect(onChange).toHaveBeenCalledTimes(1);
});

it('MaskedInput: emits once when a native input follows compositionend, controlled or uncontrolled', async () => {
  const controlled = { onChange: vi.fn(), onValueChange: vi.fn() };
  const free = { onChange: vi.fn(), onValueChange: vi.fn() };
  function Page() {
    const [value, setValue] = useState('');
    return (
      <>
        <MaskedInput aria-label="Controlled" mask="cpf" value={value} onChange={(event) => controlled.onChange(event.currentTarget.value)} onValueChange={(next, formatted) => { controlled.onValueChange(next, formatted); setValue(next); }} />
        <MaskedInput aria-label="Free" mask="cpf" onChange={(event) => free.onChange(event.currentTarget.value)} onValueChange={free.onValueChange} />
      </>
    );
  }
  mount(<Page />);
  for (const [label, spies] of [['Controlled', controlled], ['Free', free]] as const) {
    const field = input(label);
    act(() => { field.focus(); fireEvent.compositionStart(field); });
    act(() => { fireEvent.compositionUpdate(field, { data: '12345678909' }); });
    act(() => edit(field, '12345678909', 11, 'insertCompositionText'));
    expect(spies.onValueChange).not.toHaveBeenCalled();
    act(() => void fireEvent.compositionEnd(field));
    expect([field.value, spies.onChange.mock.calls.length, spies.onValueChange.mock.calls.length]).toEqual(['123.456.789-09', 0, 0]);
    act(() => edit(field, '123.456.789-09', 11, 'insertText'));
    expect([field.value, spies.onChange.mock.calls.length, spies.onValueChange.mock.calls.length]).toEqual(['123.456.789-09', 1, 1]);
    await later();
    expect([spies.onChange.mock.calls.length, spies.onValueChange.mock.calls.length]).toEqual([1, 1]);
    act(() => edit(field, '123.456.789-0', 13, 'insertText'));
    expect([field.value, spies.onChange.mock.calls.length, spies.onValueChange.mock.calls.length]).toEqual(['123.456.789-0', 2, 2]);
  }
});

it('MaskedInput: ignores an empty, cancelled or orphan composition end', () => {
  const events = { onChange: vi.fn(), onValueChange: vi.fn(), onCompositionEnd: vi.fn() };
  mount(<MaskedInput aria-label="Field" mask="cpf" defaultValue="12345678909" {...events} />);
  const field = input('Field');
  const unchanged = () => expect([field.value, events.onChange.mock.calls.length, events.onValueChange.mock.calls.length]).toEqual(['123.456.789-09', 0, 0]);
  act(() => { field.focus(); fireEvent.compositionStart(field); });
  act(() => void fireEvent.compositionEnd(field));
  expect(events.onCompositionEnd).toHaveBeenCalledTimes(1);
  unchanged();
  act(() => void fireEvent.compositionEnd(field));
  expect(events.onCompositionEnd).toHaveBeenCalledTimes(2);
  unchanged();
  act(() => { fireEvent.compositionStart(field); fireEvent.compositionUpdate(field, { data: '1234567890' }); edit(field, '1234567890', 10, 'insertCompositionText'); });
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(field, '123.456.789-09');
  act(() => void fireEvent.compositionEnd(field));
  expect(events.onCompositionEnd).toHaveBeenCalledTimes(3);
  unchanged();
  act(() => edit(field, '123.456.789-09', 11, 'insertText'));
  unchanged();
  act(() => { fireEvent.compositionStart(field); edit(field, '12345678909', 11, 'insertCompositionText'); });
  act(() => void fireEvent.compositionEnd(field));
  expect(events.onCompositionEnd).toHaveBeenCalledTimes(4);
  unchanged();
  act(() => edit(field, '123.456.789-09', 11, 'insertText'));
  unchanged();
});

it('MaskedInput: emits once when a controlled refusal or transform is followed by a native input', async () => {
  const refused = { onChange: vi.fn(), onValueChange: vi.fn() };
  const transformed = { onChange: vi.fn(), onValueChange: vi.fn() };
  function Page() {
    const [value, setValue] = useState('12345678909');
    return (
      <>
        <MaskedInput aria-label="Refused" mask="cpf" value="12345678909" onChange={(event) => refused.onChange(event.currentTarget.value)} onValueChange={refused.onValueChange} />
        <MaskedInput aria-label="Transformed" mask="cpf" value={value} onChange={(event) => transformed.onChange(event.currentTarget.value)} onValueChange={(next, formatted) => { transformed.onValueChange(next, formatted); setValue(''); }} />
      </>
    );
  }
  mount(<Page />);
  for (const [label, spies, expected] of [['Refused', refused, '123.456.789-09'], ['Transformed', transformed, '']] as const) {
    const field = input(label);
    act(() => { field.focus(); fireEvent.compositionStart(field); });
    act(() => { fireEvent.compositionUpdate(field, { data: '1234567890' }); });
    act(() => edit(field, '1234567890', 10, 'insertCompositionText'));
    act(() => void fireEvent.compositionEnd(field));
    act(() => edit(field, '123.456.789-0', 13, 'insertText'));
    await later();
    expect(field.value).toBe(expected);
    expect(spies.onChange).toHaveBeenCalledTimes(1);
    expect(spies.onValueChange).toHaveBeenCalledExactlyOnceWith('1234567890', '123.456.789-0');
  }
});

it('MaskedInput: keeps a transformed controlled value when a native input arrives after the deferred composition commit', async () => {
  const onValueChange = vi.fn();
  function Page() {
    const [value, setValue] = useState('12345678909');
    return <MaskedInput aria-label="Field" mask="cpf" value={value} onValueChange={(next, formatted) => { onValueChange(next, formatted); setValue(''); }} />;
  }
  mount(<Page />);
  const field = input('Field');
  act(() => { field.focus(); fireEvent.compositionStart(field); });
  act(() => { fireEvent.compositionUpdate(field, { data: '1234567890' }); });
  act(() => edit(field, '1234567890', 10, 'insertCompositionText'));
  act(() => void fireEvent.compositionEnd(field));
  await later();
  expect(field.value).toBe('');
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith('1234567890', '123.456.789-0');
  act(() => edit(field, '', 0, 'insertText'));
  await later();
  expect(field.value).toBe('');
  expect(onValueChange).toHaveBeenCalledTimes(1);
});

it('MaskedInput: emits a paste of the same text after the application clears the value', async () => {
  const onChange = vi.fn();
  const onValueChange = vi.fn();
  function Page() {
    const [value, setValue] = useState('');
    return <><button type="button" onClick={() => setValue('')}>clear</button><MaskedInput aria-label="Field" mask="cpf" value={value} onChange={(event) => onChange(event.currentTarget.value)} onValueChange={(next, formatted) => { onValueChange(next, formatted); setValue(next); }} /></>;
  }
  mount(<Page />);
  const field = input('Field');
  act(() => { field.focus(); fireEvent.compositionStart(field); });
  act(() => { fireEvent.compositionUpdate(field, { data: '12345678909' }); });
  act(() => edit(field, '12345678909', 11, 'insertCompositionText'));
  act(() => void fireEvent.compositionEnd(field));
  await later();
  expect([field.value, onValueChange.mock.calls.length, onChange.mock.calls.length]).toEqual(['123.456.789-09', 1, 1]);
  press(screen.getByText('clear'));
  expect(field.value).toBe('');
  act(() => edit(field, '123.456.789-09', 11, 'insertFromPaste'));
  expect(field.value).toBe('123.456.789-09');
  expect([onValueChange.mock.calls.length, onChange.mock.calls.length]).toEqual([2, 2]);
  expect(onValueChange).toHaveBeenLastCalledWith('12345678909', '123.456.789-09');
});

it('MaskedInput: cancels a pending composition commit on a reset, and leaves no native input event', async () => {
  const onChange = vi.fn();
  const onValueChange = vi.fn();
  function Page() {
    const [value, setValue] = useState('12345678909');
    return <form><output>{value}</output><MaskedInput aria-label="Field" mask="cpf" value={value} onChange={(event) => onChange(event.currentTarget.value)} onValueChange={(next, formatted) => { onValueChange(next, formatted); setValue(next); }} /></form>;
  }
  mount(<Page />);
  const form = root.querySelector('form') as HTMLFormElement;
  const field = input('Field');
  act(() => { field.focus(); fireEvent.compositionStart(field); });
  act(() => { fireEvent.compositionUpdate(field, { data: '1234567890' }); });
  act(() => edit(field, '1234567890', 10, 'insertCompositionText'));
  act(() => void fireEvent.compositionEnd(field));
  const inputs = vi.fn();
  document.addEventListener('input', inputs, true);
  try {
    act(() => { form.reset(); });
    await later();
    expect(field.value).toBe('123.456.789-09');
    expect(root.querySelector('output')?.textContent).toBe('12345678909');
    expect([onChange.mock.calls.length, onValueChange.mock.calls.length, inputs.mock.calls.length]).toEqual([0, 0, 0]);
  } finally {
    document.removeEventListener('input', inputs, true);
  }
});

it('MaskedInput: cancels a pending composition commit timer on unmount', () => {
  vi.useFakeTimers();
  try {
    const onChange = vi.fn();
    const onValueChange = vi.fn();
    mount(<MaskedInput aria-label="Field" mask="cpf" value="12345678909" onChange={(event) => onChange(event.currentTarget.value)} onValueChange={onValueChange} />);
    const field = input('Field');
    const before = vi.getTimerCount();
    act(() => { field.focus(); fireEvent.compositionStart(field); });
    act(() => edit(field, '1234567890', 10, 'insertCompositionText'));
    act(() => void fireEvent.compositionEnd(field));
    const pending = vi.getTimerCount();
    expect(pending).toBeGreaterThan(before);
    act(() => render(null, root));
    expect(vi.getTimerCount()).toBe(pending - 1);
    act(() => { vi.runAllTimers(); });
    expect([onChange.mock.calls.length, onValueChange.mock.calls.length]).toEqual([0, 0]);
  } finally {
    vi.useRealTimers();
  }
});

it('MaskedInput: keeps a pending composition commit when the reset is prevented', async () => {
  const onChange = vi.fn();
  const onValueChange = vi.fn();
  function Page() {
    const [value, setValue] = useState('12345678909');
    return <form><output>{value}</output><MaskedInput aria-label="Field" mask="cpf" value={value} onChange={(event) => onChange(event.currentTarget.value)} onValueChange={(next, formatted) => { onValueChange(next, formatted); setValue(next); }} /></form>;
  }
  mount(<Page />);
  const form = root.querySelector('form') as HTMLFormElement;
  const field = input('Field');
  const stop = (event: Event) => event.preventDefault();
  form.addEventListener('reset', stop);
  act(() => { field.focus(); fireEvent.compositionStart(field); });
  act(() => { fireEvent.compositionUpdate(field, { data: '1234567890' }); });
  act(() => edit(field, '1234567890', 10, 'insertCompositionText'));
  act(() => void fireEvent.compositionEnd(field));
  act(() => { form.reset(); });
  await later();
  expect(field.value).toBe('123.456.789-0');
  expect(root.querySelector('output')?.textContent).toBe('1234567890');
  expect([onChange.mock.calls.length, onValueChange.mock.calls.length]).toEqual([1, 1]);
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith('1234567890', '123.456.789-0');
  form.removeEventListener('reset', stop);
});

it('Modal, ConfirmDialog, toast and DataTable work too', async () => {
  const onClose = vi.fn();
  function Page() {
    const [open, setOpen] = useState(false);
    return (
      <TupikUiProvider data>
        <button onClick={() => setOpen(true)}>open</button>
        <Modal open={open} title="Edit" onClose={(value) => { onClose(value); setOpen(false); }}><Menu label="More" items={[{ label: 'Copy' }]} /></Modal>
        <ConfirmDialog open={false} title="Sure?" confirmLabel="Yes" onConfirm={() => undefined} onClose={() => undefined} />
        <DataTable columns={[{ key: 'name', header: 'Name', sortable: true }]} rows={[{ id: 1, name: 'Caio' }, { id: 2, name: 'Ana' }]} rowKey="id" />
      </TupikUiProvider>
    );
  }
  mount(<Page />);
  press(screen.getByText('open'));
  const dialog = root.querySelector('dialog') as HTMLDialogElement;
  expect(dialog.open).toBe(true);
  // Esc closes the menu, and the browser is told not to close the dialog around it.
  press(screen.getByText('More'));
  let stopped = false;
  act(() => { stopped = !key('Escape'); });
  expect([stopped, dialog.open, screen.getByText('More').getAttribute('aria-expanded')]).toEqual([true, true, 'false']);
  press(dialog.querySelector('.close') as Element);
  await later();
  expect(onClose).toHaveBeenCalledExactlyOnceWith('');
  expect(dialog.open).toBe(false);
  press(screen.getByText('Name'));
  expect([...root.querySelectorAll('tbody tr')].map((row) => row.textContent)).toEqual(['Ana', 'Caio']);
  toast('Saved', { tone: 'success' });
  await vi.waitFor(() => expect(document.querySelector('.toast-success')?.textContent).toContain('Saved'));
});
