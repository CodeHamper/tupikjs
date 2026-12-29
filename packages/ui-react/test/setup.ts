import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// jsdom has <dialog> without its methods. As in a browser: the focus goes in and comes back, and `close` arrives later.
if (typeof HTMLDialogElement !== 'undefined') {
  const openers = new WeakMap<HTMLDialogElement, Element | null>();
  Object.assign(HTMLDialogElement.prototype, {
    returnValue: '',
    showModal(this: HTMLDialogElement) {
      if (this.open) throw new DOMException('already open', 'InvalidStateError');
      openers.set(this, document.activeElement);
      this.setAttribute('open', '');
      this.querySelector<HTMLElement>('button, input')?.focus();
    },
    close(this: HTMLDialogElement, value?: string) {
      if (!this.open) return;
      this.removeAttribute('open');
      if (value !== undefined) this.returnValue = value;
      (openers.get(this) as HTMLElement | null | undefined)?.focus();
      setTimeout(() => this.dispatchEvent(new Event('close')));
    },
  });
  // Nor does it have popovers. The `toggle` event is a task of its own too.
  const popover = (state: 'open' | 'closed') =>
    function (this: HTMLElement) {
      if (this.hasAttribute('data-shown') === (state === 'open')) {
        if (state === 'open') throw new DOMException('already open', 'InvalidStateError');
        return;
      }
      this.toggleAttribute('data-shown', state === 'open');
      this.style.display = state === 'open' ? 'block' : ''; // its stylesheet hides [popover]
      setTimeout(() => this.dispatchEvent(Object.assign(new Event('toggle'), { newState: state })));
    };
  Object.assign(HTMLElement.prototype, { showPopover: popover('open'), hidePopover: popover('closed') });
  window.matchMedia = (() => ({ matches: false })) as unknown as typeof window.matchMedia; // the only part ui.js reads
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
