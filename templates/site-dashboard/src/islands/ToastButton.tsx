import { island } from '@tupik/pages';

interface ToastButtonProps {
  readonly label: string;
  readonly message: string;
  readonly tone?: 'neutral' | 'success' | 'info' | 'warning' | 'danger';
}

/** Island: a button that confirms the action with the ui.js toast (tk:toast). Props are plain JSON. */
export default island('ToastButton', function ToastButton({ label, message, tone = 'success' }: ToastButtonProps) {
  return (
    <button
      class="btn btn-sm"
      type="button"
      onClick={() => document.dispatchEvent(new CustomEvent('tk:toast', { detail: { message, tone, timeoutMs: 4000 } }))}
    >
      {label}
    </button>
  );
});
