import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef, StrictMode } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Combobox, loadTupikUi, type ComboboxProps } from '../src/index.js';
import { edit, key } from './browser.js';

beforeAll(async () => void (await loadTupikUi()));

const options = [
  { value: 'rec', label: 'Recife', keywords: 'Pernambuco' },
  { value: 'sao', label: 'São Paulo' },
  { value: 'bsb', label: 'Brasília', disabled: true },
  { value: 'sal', label: 'Salvador' },
];
const field = () => screen.getByRole<HTMLInputElement>('combobox');
const listed = () => [...document.querySelectorAll('[role=listbox] [role=option]')].map((option) => option.textContent);
const active = () => document.getElementById(field().getAttribute('aria-activedescendant') ?? '-')?.textContent ?? null;
const isOpen = () => {
  const open = field().getAttribute('aria-expanded') === 'true';
  expect(document.getElementById(field().getAttribute('aria-controls') ?? '')?.hidden).toBe(!open);
  return open;
};
const write = (text: string) => act(() => { field().focus(); edit(field(), text); });
const mount = (props: Partial<ComboboxProps> = {}) => {
  const sent = vi.fn((event: Event) => event.preventDefault());
  const view = render(<StrictMode><form onSubmit={(event) => sent(event.nativeEvent)}><Combobox aria-label="City" name="city" options={options} {...props} /><button>next</button></form></StrictMode>);
  return { ...view, sent, value: () => new FormData(document.querySelector('form') as HTMLFormElement).get('city') };
};

describe('Combobox', () => {
  it('chooses with the keyboard, over what is disabled, and sends the value in the form', () => {
    const onValueChange = vi.fn();
    const { value } = mount({ onValueChange });
    act(() => field().focus());
    expect(isOpen()).toBe(false);
    expect(key('ArrowDown')).toBe(false);
    expect(isOpen()).toBe(true);
    expect(active()).toBeNull();
    const steps: [string, string][] = [['ArrowDown', 'Recife'], ['ArrowDown', 'São Paulo'], ['ArrowDown', 'Salvador'], ['ArrowDown', 'Recife'], ['ArrowUp', 'Salvador']];
    for (const [name, label] of steps) {
      key(name);
      expect(active()).toBe(label);
      expect(document.querySelectorAll('[aria-selected=true]')).toHaveLength(1);
    }
    expect(document.activeElement).toBe(field());
    expect(key('Enter')).toBe(false);
    expect(isOpen()).toBe(false);
    expect(field().value).toBe('Salvador');
    expect(value()).toBe('sal');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('sal', options[3]);
    // Closed, Enter is the form's again; and it opens on the choice.
    expect(key('Enter')).toBe(true);
    key('ArrowDown');
    expect(active()).toBe('Salvador');
  });

  it('filters without accents, in any order and by keyword, and says when there is nothing', () => {
    mount();
    write('sao');
    expect(isOpen()).toBe(true);
    expect(listed()).toEqual(['São Paulo']);
    write('paulo s');
    expect(listed()).toEqual(['São Paulo']);
    write('pernam');
    expect(listed()).toEqual(['Recife']);
    expect(screen.getByRole('status').textContent).toBe('');
    write('xyz');
    expect(listed()).toEqual(['No results']);
    expect(screen.getByRole('status').textContent).toBe('No results');
    key('ArrowDown');
    expect(active()).toBeNull();
    expect(key('Enter')).toBe(false);
    expect(isOpen()).toBe(true);
  });

  it('chooses with a click, without taking the focus out of the field', () => {
    const { value } = mount();
    act(() => field().focus());
    fireEvent.click(field());
    expect(isOpen()).toBe(true);
    expect(fireEvent.mouseDown(screen.getByText('Salvador'))).toBe(false);
    fireEvent.click(screen.getByText('Brasília'));
    expect(isOpen()).toBe(true);
    fireEvent.click(screen.getByText('Salvador'));
    expect(isOpen()).toBe(false);
    expect(value()).toBe('sal');
  });

  it('puts the last choice back when the person leaves or presses Esc, and empties when they erase it', () => {
    const onValueChange = vi.fn();
    const { value } = mount({ defaultValue: 'rec', onValueChange });
    act(() => field().focus());
    write('Sal');
    expect(key('Escape')).toBe(false);
    expect([field().value, isOpen()]).toEqual(['Recife', false]);
    expect(key('Escape')).toBe(true);
    write('Sal');
    act(() => screen.getByText('next').focus());
    expect([field().value, isOpen()]).toEqual(['Recife', false]);
    expect(onValueChange).not.toHaveBeenCalled();
    act(() => field().focus());
    write('');
    act(() => screen.getByText('next').focus());
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null, null);
    expect(value()).toBe('');
  });

  it('says nothing when the same option is chosen again, and keeps the search when only the window loses the focus', () => {
    const onValueChange = vi.fn();
    mount({ defaultValue: 'rec', onValueChange });
    write('rec');
    fireEvent.blur(field()); // the field is still the active element of the page
    expect([field().value, isOpen()]).toEqual(['rec', true]);
    fireEvent.click(screen.getByText('Recife'));
    expect([field().value, isOpen()]).toEqual(['Recife', false]);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('takes an option typed in full as chosen, but not a disabled one', () => {
    const { value } = mount();
    for (const [text, sent] of [['sao paulo ', 'sao'], ['brasilia', 'sao']] as const) {
      act(() => field().focus());
      write(text);
      act(() => screen.getByText('next').focus());
      expect(value()).toBe(sent);
    }
  });

  it('obeys the prop, also when the application refuses the choice', () => {
    mount({ value: 'rec' });
    fireEvent.click(field());
    fireEvent.click(screen.getByText('Salvador'));
    expect(field().value).toBe('Recife');
  });

  it('leaves the search to the server with remote, and keeps the name of the choice', () => {
    const onSearch = vi.fn();
    const page = (props: Partial<ComboboxProps>) => <Combobox aria-label="City" options={options} remote defaultValue="rec" onSearch={onSearch} {...props} />;
    const { rerender } = render(page({}));
    expect(field().value).toBe('Recife');
    write('zz');
    expect(onSearch).toHaveBeenCalledExactlyOnceWith('zz');
    expect(listed()).toHaveLength(4);
    rerender(page({ options: [], busy: true, labels: { busy: 'Buscando…', list: 'Cidades' } }));
    expect(listed()).toEqual(['Buscando…']);
    expect(screen.getByRole('listbox', { name: 'Cidades' }).getAttribute('aria-busy')).toBe('true');
    key('Escape');
    rerender(page({ options: [], labels: { empty: 'Nada' } }));
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(field().value).toBe('Recife');
  });

  it('goes back to the first choice when the form is reset, unless the application stops it', async () => {
    const onValueChange = vi.fn();
    const { value, rerender } = mount({ defaultValue: 'rec', onValueChange });
    const form = document.querySelector('form') as HTMLFormElement;
    const reset = () => act(async () => { form.reset(); await new Promise((resolve) => setTimeout(resolve, 5)); });
    fireEvent.click(field());
    fireEvent.click(screen.getByText('Salvador'));
    expect(value()).toBe('sal');
    const stop = (event: Event) => event.preventDefault();
    form.addEventListener('reset', stop);
    await reset();
    expect([field().value, value()]).toEqual(['Salvador', 'sal']);
    form.removeEventListener('reset', stop);
    write('São');
    await reset();
    expect([field().value, value(), isOpen()]).toEqual(['Recife', 'rec', false]);
    expect(onValueChange).toHaveBeenCalledTimes(1); // as in a native field, a reset is not a change
    // The state of the application is not ours to reset.
    rerender(<form><Combobox aria-label="City" name="city" options={options} defaultValue="rec" value="sal" /></form>);
    await act(async () => { document.querySelector('form')?.reset(); await new Promise((resolve) => setTimeout(resolve, 5)); });
    expect(field().value).toBe('Salvador');
  });

  it('knows the name of the first choice after a reset, also when a remote search took it out', async () => {
    const page = (list: typeof options) => <form><Combobox aria-label="City" options={list} remote defaultValue="rec" /></form>;
    const { rerender } = render(page(options));
    rerender(page(options.slice(3)));
    fireEvent.click(field());
    fireEvent.click(screen.getByText('Salvador'));
    expect(field().value).toBe('Salvador');
    await act(async () => { document.querySelector('form')?.reset(); await new Promise((resolve) => setTimeout(resolve, 5)); });
    expect(field().value).toBe('Recife');
  });

  it('does not open when disabled or read-only, and passes the props on', () => {
    const ref = createRef<HTMLInputElement>();
    const onKeyDown = vi.fn((event: { key: string; preventDefault(): void }) => { if (event.key === 'ArrowUp') event.preventDefault(); });
    const { rerender } = render(<Combobox ref={ref} id="city" className="input-lg" aria-label="City" options={options} readOnly />);
    fireEvent.click(field());
    expect(isOpen()).toBe(false);
    expect([ref.current, field().id, field().className]).toEqual([field(), 'city', 'input input-lg']);
    rerender(<Combobox aria-label="City" options={options} name="city" disabled />);
    fireEvent.click(field());
    expect(isOpen()).toBe(false);
    expect(document.querySelector<HTMLInputElement>('[name=city]')?.disabled).toBe(true);
    rerender(<Combobox aria-label="City" options={options} onKeyDown={onKeyDown} />);
    fireEvent.keyDown(field(), { key: 'ArrowUp' });
    expect(isOpen()).toBe(false);
    fireEvent.keyDown(field(), { key: 'ArrowDown', ctrlKey: true });
    fireEvent.keyDown(field(), { key: 'ArrowDown', isComposing: true });
    expect(isOpen()).toBe(false);
  });
});
