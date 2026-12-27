import type { ToastDetail } from './events.js';
import { currentApi, loadTupikUi } from './scripts.js';

export type ToastOptions = Omit<ToastDetail, 'message'>;

/**
 * Shows a toast: dispatches `tk:toast` on the document, which `@tupik/ui/js` turns into a `.toast` in a live region.
 * Without `timeoutMs` it leaves after 5 seconds; `0` keeps it until the person closes it. When the script is not on the page
 * yet, it is loaded first, so the message is not lost. Does nothing on the server.
 */
export function toast(message: string, options: ToastOptions = {}): void {
  if (typeof document === 'undefined') return;
  const detail: ToastDetail = { message, ...options };
  const send = (): void => void document.dispatchEvent(new CustomEvent('tk:toast', { detail }));
  if (currentApi()) send();
  // Even without the script, a listener of the application still gets the event.
  else loadTupikUi().then(send, send);
}
