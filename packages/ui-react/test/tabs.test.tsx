import { fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Tabs, loadTupikUi, type TabsProps } from '../src/index.js';
import { key } from './browser.js';

// The real script is on the page: it must not write on these tabs.
beforeAll(async () => void (await loadTupikUi()));

const items = [
  { value: 'day', label: 'Day', content: <input aria-label="note" /> },
  { value: 'week', label: 'Week', content: 'Seven days' },
  { value: 'year', label: 'Year', content: 'Not yet', disabled: true },
  { value: 'month', label: 'Month', content: 'Thirty days' },
];
const tabs = () => screen.getAllByRole('tab');
const selected = () => tabs().filter((tab) => tab.getAttribute('aria-selected') === 'true').map((tab) => tab.textContent);
const stops = () => tabs().filter((tab) => tab.tabIndex === 0).map((tab) => tab.textContent);
const mount = (props: Partial<TabsProps> = {}) => render(<StrictMode><Tabs aria-label="Period" items={items} {...props} /></StrictMode>);

describe('Tabs', () => {
  it('links the list, the tabs and the panels, and opens the first tab', () => {
    mount();
    expect(screen.getByRole('tablist', { name: 'Period' }).className).toBe('tabs');
    expect(selected()).toEqual(['Day']);
    expect(stops()).toEqual(['Day']);
    const panel = screen.getByRole('tabpanel', { name: 'Day' });
    expect(panel.id).toBe(tabs()[0]?.getAttribute('aria-controls'));
    for (const tab of tabs()) expect(document.getElementById(tab.getAttribute('aria-controls') ?? '')).not.toBeNull();
  });

  it('selects with a click and with the arrows, going round and skipping a disabled tab', () => {
    const onValueChange = vi.fn();
    mount({ onValueChange });
    fireEvent.click(screen.getByText('Week'));
    expect(selected()).toEqual(['Week']);
    screen.getByText('Week').focus();
    const steps: [string, string][] = [['ArrowRight', 'Month'], ['ArrowRight', 'Day'], ['ArrowLeft', 'Month'], ['Home', 'Day'], ['End', 'Month']];
    for (const [name, label] of steps) {
      expect(key(name), name).toBe(false);
      expect(document.activeElement?.textContent, name).toBe(label);
      expect(selected(), name).toEqual([label]);
      expect(stops(), name).toEqual([label]);
    }
    expect(onValueChange.mock.calls.flat()).toEqual(['week', 'month', 'day', 'month', 'day', 'month']);
    fireEvent.click(screen.getByText('Month')); // the open one: nothing changed
    expect(onValueChange).toHaveBeenCalledTimes(6);
    fireEvent.click(screen.getByText('Year'));
    expect(selected()).toEqual(['Month']);
  });

  it('leaves shortcuts and other keys to the browser', () => {
    mount();
    tabs()[0]?.focus();
    for (const [name, init] of [['ArrowRight', { altKey: true }], ['Home', { ctrlKey: true }], ['End', { shiftKey: true }], ['ArrowDown', {}], ['a', {}]] as const) expect(key(name, init), name).toBe(true);
    expect(selected()).toEqual(['Day']);
  });

  it('only moves the focus with manual activation', () => {
    mount({ activation: 'manual' });
    tabs()[0]?.focus();
    key('ArrowRight');
    expect(document.activeElement?.textContent).toBe('Week');
    expect(selected()).toEqual(['Day']);
  });

  it('uses the vertical arrows in a vertical list, and mirrors the others from right to left', () => {
    const { unmount } = mount({ orientation: 'vertical', pills: true });
    expect(screen.getByRole('tablist').getAttribute('aria-orientation')).toBe('vertical');
    expect(screen.getByRole('tablist').className).toBe('tabs-pills');
    tabs()[0]?.focus();
    expect(key('ArrowRight')).toBe(true);
    key('ArrowDown');
    expect(selected()).toEqual(['Week']);
    unmount();
    mount({ style: { direction: 'rtl' } });
    tabs()[0]?.focus();
    key('ArrowLeft');
    expect(selected()).toEqual(['Week']);
  });

  it('obeys the prop, also when the application refuses the change', () => {
    const onValueChange = vi.fn();
    const { rerender } = mount({ value: 'day', onValueChange });
    fireEvent.click(screen.getByText('Week'));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('week');
    // Without data-controlled, ui.js would have selected it on its own.
    expect(selected()).toEqual(['Day']);
    expect(screen.getByRole('tabpanel').textContent).toBe('');
    rerender(<StrictMode><Tabs items={items} value="week" /></StrictMode>);
    expect(selected()).toEqual(['Week']);
    rerender(<StrictMode><Tabs items={items} value="gone" /></StrictMode>);
    expect(selected()).toEqual([]);
    expect(stops()).toEqual(['Day']);
  });

  it('mounts only the open panel, or every one with keepMounted', () => {
    const { unmount } = mount();
    fireEvent.change(screen.getByLabelText('note'), { target: { value: 'x' } });
    fireEvent.click(screen.getByText('Week'));
    expect(screen.queryByLabelText('note')).toBeNull();
    unmount();
    mount({ keepMounted: true });
    fireEvent.change(screen.getByLabelText('note'), { target: { value: 'x' } });
    fireEvent.click(screen.getByText('Week'));
    fireEvent.click(screen.getByText('Day'));
    expect(screen.getByLabelText<HTMLInputElement>('note').value).toBe('x');
  });

  it('opens another tab when the open one leaves the list', () => {
    function Page() {
      const [all, setAll] = useState(items);
      return <><button onClick={() => setAll(items.slice(1))}>remove</button><Tabs items={all} /></>;
    }
    render(<Page />);
    fireEvent.click(screen.getByText('remove'));
    expect(selected()).toEqual(['Week']);
  });

  it('renders only the list when the content is somewhere else', () => {
    mount({ items: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }], defaultValue: 'b', className: 'mt-4', id: 'views' });
    expect(selected()).toEqual(['B']);
    expect(screen.queryByRole('tabpanel')).toBeNull();
    expect(tabs()[0]?.hasAttribute('aria-controls')).toBe(false);
    expect(document.getElementById('views')?.className).toBe('mt-4');
  });

  it.each(['value', 'defaultValue'] as const)('lets the keyboard in when the %s is a disabled tab', (prop) => {
    const onValueChange = vi.fn();
    mount({ [prop]: 'year', onValueChange });
    expect(selected()).toEqual(['Year']);
    expect(stops()).toEqual(['Day']);
    tabs()[0]?.focus();
    key('ArrowRight');
    expect(document.activeElement?.textContent).toBe('Week');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('week');
    expect(selected()).toEqual([prop === 'value' ? 'Year' : 'Week']);
  });

  it('skips the disabled tabs at the start, and has no stop when every tab is disabled', () => {
    const off = items.map((item) => ({ ...item, disabled: item.value !== 'month' }));
    const { rerender } = mount({ items: off, value: 'week' });
    expect(stops()).toEqual(['Month']);
    for (const value of ['week', undefined]) {
      rerender(<StrictMode><Tabs items={items.map((item) => ({ ...item, disabled: true }))} value={value} /></StrictMode>);
      expect(stops()).toEqual([]);
      expect(selected()).toEqual(value ? ['Week'] : []);
    }
  });
});
