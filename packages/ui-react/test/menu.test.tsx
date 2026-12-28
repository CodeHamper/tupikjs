import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Menu, Modal, loadTupikUi, type MenuItem, type MenuProps } from '../src/index.js';
import { key } from './browser.js';

beforeAll(async () => void (await loadTupikUi()));

const run = { edit: vi.fn(), remove: vi.fn(), open: vi.fn() };
const items: MenuItem[] = [
  { type: 'label', label: 'Customer' },
  { label: 'Edit', onSelect: run.edit, icon: <svg aria-hidden="true" /> },
  { label: 'Archive', disabled: true, onSelect: run.edit },
  { label: 'Éxport', href: '#export', onSelect: run.open },
  { type: 'separator' },
  { label: 'Delete', danger: true, onSelect: run.remove },
];
const button = () => screen.getByRole('button', { name: 'Actions' });
const isOpen = () => {
  const open = button().getAttribute('aria-expanded') === 'true';
  expect(document.getElementById(button().getAttribute('aria-controls') ?? '')?.hidden).toBe(!open);
  expect(button().parentElement?.dataset['state']).toBe(open ? 'open' : 'closed');
  return open;
};
const focused = () => document.activeElement?.textContent;
const mount = (props: Partial<MenuProps> = {}) => {
  for (const spy of Object.values(run)) spy.mockReset();
  return render(<StrictMode><Menu label="Actions" items={items} {...props} /><button>outside</button></StrictMode>);
};

describe('Menu', () => {
  it('opens on the first item with a click, and says what it is', () => {
    mount({ align: 'end', up: true, className: 'ml-2', buttonClassName: 'btn btn-ghost' });
    expect(isOpen()).toBe(false);
    expect(screen.queryByRole('menu')).toBeNull();
    fireEvent.click(button());
    expect(isOpen()).toBe(true);
    expect(focused()).toBe('Edit');
    expect(screen.getByRole('menu', { name: 'Actions' })).toBeTruthy();
    expect(button().getAttribute('aria-haspopup')).toBe('menu');
    expect(button().className).toBe('btn btn-ghost');
    expect(button().parentElement?.className).toBe('dropdown dropdown-end dropdown-up ml-2');
    expect(screen.getByText('Delete').className).toBe('menu-item menu-item-danger');
    fireEvent.click(button());
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(button());
  });

  it('moves with the keyboard, over what is disabled', () => {
    mount();
    button().focus();
    expect(key('x')).toBe(true);
    expect(isOpen()).toBe(false);
    expect(key('ArrowUp')).toBe(false);
    expect(focused()).toBe('Delete');
    const steps: [string, string][] = [['ArrowDown', 'Edit'], ['ArrowDown', 'Éxport'], ['ArrowUp', 'Edit'], ['ArrowUp', 'Delete'], ['Home', 'Edit'], ['End', 'Delete'], ['e', 'Edit'], ['e', 'Éxport'], ['D', 'Delete']];
    for (const [name, label] of steps) {
      expect(key(name), name).toBe(false);
      expect(focused(), name).toBe(label);
    }
    expect(key('a')).toBe(true); // the disabled one
    expect(key('e', { ctrlKey: true })).toBe(true);
    expect(key('Escape')).toBe(false);
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(button());
    expect(key('Escape')).toBe(true);
    key('ArrowDown');
    expect(focused()).toBe('Edit');
  });

  it('goes to an item with the arrows when it is open and the focus is on the button', () => {
    mount();
    fireEvent.click(button());
    act(() => button().focus());
    key('ArrowUp');
    expect(focused()).toBe('Delete');
  });

  it('closes, gives the focus back and only then runs the action', () => {
    mount();
    run.remove.mockImplementation(() => expect(document.activeElement).toBe(button()));
    fireEvent.click(button());
    fireEvent.click(screen.getByText('Delete'));
    expect(run.remove).toHaveBeenCalledTimes(1);
    expect(isOpen()).toBe(false);
    fireEvent.click(screen.getByText('Delete')); // a double click, while the menu fades out
    expect(run.remove).toHaveBeenCalledTimes(1);
  });

  it('closes with Shift+Tab, on the button, and leaves Tab to the browser', () => {
    mount();
    for (const steps of [[], ['End']]) {
      fireEvent.click(button());
      for (const name of steps) key(name);
      expect(key('Tab')).toBe(true);
      expect(key('Tab', { shiftKey: true })).toBe(false);
      expect(isOpen()).toBe(false);
      expect(document.activeElement).toBe(button());
    }
    expect(key('Tab', { shiftKey: true })).toBe(true);
  });

  it('does nothing on a disabled item, and stays open', () => {
    mount();
    fireEvent.click(button());
    expect(screen.getByText('Archive').getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(screen.getByText('Archive'));
    expect(run.edit).not.toHaveBeenCalled();
    expect(isOpen()).toBe(true);
  });

  it('answers to Space on a link, and lets the application keep the page', () => {
    mount();
    run.open.mockImplementation((event: MouseEvent) => event.preventDefault());
    fireEvent.click(button());
    key('e');
    expect(document.activeElement?.tagName).toBe('A');
    expect(key(' ')).toBe(false);
    expect(run.open).toHaveBeenCalledTimes(1);
    expect(location.hash).toBe('');
  });

  it('closes with a press outside or when the focus leaves, and not when the window loses the focus', () => {
    mount();
    fireEvent.click(button());
    fireEvent.pointerDown(screen.getByText('Customer'));
    fireEvent.blur(document.activeElement as Element, { relatedTarget: null });
    expect(isOpen()).toBe(true);
    fireEvent.pointerDown(screen.getByText('outside'));
    expect(isOpen()).toBe(false);
    fireEvent.click(button());
    act(() => screen.getByText('outside').focus());
    expect(isOpen()).toBe(false);
    expect(focused()).toBe('outside');
  });

  it('does not open when it is disabled', () => {
    mount({ disabled: true });
    fireEvent.click(button());
    fireEvent.keyDown(button(), { key: 'ArrowDown' });
    expect(isOpen()).toBe(false);
  });

  it('names a button that has only an icon', () => {
    mount({ label: <svg aria-hidden="true" />, 'aria-label': 'Actions' });
    fireEvent.click(button());
    expect(screen.getByRole('menu', { name: 'Actions' })).toBeTruthy();
  });

  it('lets a dialog opened by an item give the focus back to the button', async () => {
    function Page() {
      const [open, setOpen] = useState(false);
      return <><Menu label="Actions" items={[{ label: 'Rename', onSelect: () => setOpen(true) }]} /><Modal open={open} title="Rename" onClose={() => setOpen(false)}><input aria-label="name" /></Modal></>;
    }
    render(<Page />);
    fireEvent.click(button());
    fireEvent.click(screen.getByText('Rename', { selector: '[role=menuitem]' }));
    expect(document.querySelector('dialog')?.open).toBe(true);
    fireEvent.click(screen.getByLabelText('Close'));
    await act(() => new Promise((resolve) => setTimeout(resolve, 5)));
    expect(document.activeElement).toBe(button());
  });
});
