import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, useRef, useState } from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog, Modal, loadTupikUi, type ModalProps } from '../src/index.js';

beforeAll(async () => void (await loadTupikUi()));

const dialog = () => document.querySelector('dialog') as HTMLDialogElement;
/** The `close` event is a task of its own, as in a browser. */
const later = () => act(() => new Promise((resolve) => setTimeout(resolve, 5)));

function Page({ refuse = false, onClose, ...props }: Partial<ModalProps> & { refuse?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>open</button>
      <button onClick={() => setOpen(false)}>shut</button>
      <Modal title="Edit" description="The customer" {...props} open={open} onClose={(value) => { onClose?.(value); if (!refuse) setOpen(false); }}>
        <input aria-label="name" />
      </Modal>
    </>
  );
}
const press = (name: string) => fireEvent.click(screen.getByText(name));

describe('Modal', () => {
  it('opens as a modal and closes by the prop, without calling onClose', async () => {
    const show = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    const onClose = vi.fn();
    render(<Page onClose={onClose} />);
    expect(dialog().open).toBe(false);
    press('open');
    expect(dialog().open).toBe(true);
    expect(show).toHaveBeenCalledTimes(1);
    press('shut');
    expect(dialog().open).toBe(false);
    await later();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('tells the application once when the person closes it with Esc or with the ×', async () => {
    const onClose = vi.fn();
    render(<StrictMode><Page onClose={onClose} /></StrictMode>);
    press('open');
    // Esc in a browser: `cancel`, and `close` if nobody stopped it.
    act(() => {
      if (dialog().dispatchEvent(new Event('cancel', { cancelable: true }))) dialog().close();
    });
    await later();
    expect(onClose).toHaveBeenCalledTimes(1);
    press('open');
    fireEvent.click(screen.getByLabelText('Close')); // the real ui.js closes it
    expect(dialog().open).toBe(false);
    await later();
    expect(onClose).toHaveBeenCalledTimes(2);
    press('open');
    expect(dialog().open).toBe(true);
  });

  it('passes the value of the button and stays open when the application refuses', async () => {
    const onClose = vi.fn();
    render(<Page refuse onClose={onClose} footer={<button data-close="later">Later</button>} />);
    press('open');
    press('Later');
    await later();
    expect(onClose).toHaveBeenCalledExactlyOnceWith('later');
    expect(dialog().open).toBe(true);
  });

  it('is not fooled by the late close event of a dialog that opened again', async () => {
    const onClose = vi.fn();
    render(<Page onClose={onClose} />);
    press('open');
    press('shut');
    press('open');
    await later();
    expect(onClose).not.toHaveBeenCalled();
    expect(dialog().open).toBe(true);
  });

  it('names the dialog, and leaves the header out without a title', () => {
    const view = render(<Modal open onClose={() => undefined} title="Edit" description="The customer" className="drawer" id="edit" />);
    expect(screen.getByRole('dialog', { name: 'Edit', description: 'The customer' }).className).toBe('modal drawer');
    expect(document.querySelector('.modal-body, .modal-footer')).toBeNull();
    view.rerender(<Modal open onClose={() => undefined} aria-label="Search">x</Modal>);
    expect(screen.getByRole('dialog', { name: 'Search' }).querySelector('.modal-header')).toBeNull();
  });

  it('marks the element that gets the focus, by ref or by selector', () => {
    const WithRef = () => {
      const field = useRef<HTMLInputElement>(null);
      return <Modal open onClose={() => undefined} aria-label="a" autofocus={field}><input aria-label="one" /><input aria-label="two" ref={field} /></Modal>;
    };
    const view = render(<WithRef />);
    expect(screen.getByLabelText('two').hasAttribute('data-autofocus')).toBe(true);
    view.unmount();
    render(<Modal open onClose={() => undefined} aria-label="b" autofocus="[name=last]"><input name="last" aria-label="last" /></Modal>);
    expect(screen.getByLabelText('last').hasAttribute('data-autofocus')).toBe(true);
  });

  it('closes before it leaves the page, and the focus goes back', () => {
    const view = render(<><button>opener</button></>);
    screen.getByText('opener').focus();
    view.rerender(<><button>opener</button><Modal open onClose={() => undefined} title="Edit" /></>);
    const element = dialog();
    expect(element.contains(document.activeElement)).toBe(true);
    view.rerender(<><button>opener</button></>);
    expect(element.open).toBe(false);
    expect(document.activeElement).toBe(screen.getByText('opener'));
  });
});

describe('ConfirmDialog', () => {
  it('is a data-confirm dialog where only the marked button confirms', async () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    const props = { title: 'Delete?', confirmLabel: 'Delete', onConfirm, onClose };
    const view = render(<ConfirmDialog open {...props} />);
    expect(dialog().hasAttribute('data-confirm')).toBe(true);
    const button = screen.getByText('Delete');
    expect(button.className).toBe('btn btn-danger');
    expect(button.hasAttribute('data-confirm')).toBe(true);
    fireEvent.click(button);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(dialog().open).toBe(true);
    view.rerender(<ConfirmDialog open {...props} busy tone="primary" />);
    expect(button).toMatchObject({ disabled: true, className: 'btn btn-primary' });
    fireEvent.click(screen.getByText('Cancel'));
    await later();
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
