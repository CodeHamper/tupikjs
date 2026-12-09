import { Icon } from './Icon.js';

interface UndoToastProps {
  readonly title: string;
  readonly text: string;
  /** Seconds before the change becomes final; the bar empties over this time. */
  readonly seconds: number;
  readonly onUndo: () => void;
  readonly onExpire: () => void;
}

/** Undo after a delete: the change is applied at once and kept only when the timer ends without Undo. */
export function UndoToast({ title, text, seconds, onUndo, onExpire }: UndoToastProps) {
  return (
    <div class="toast-region" aria-live="off">
      <div class="toast toast-inverse toast-neutral" role="status">
        <Icon name="trash" />
        <div>
          <p class="toast-title">{title}</p>
          <p class="toast-text">{text}</p>
        </div>
        <button class="btn btn-sm" type="button" onClick={onUndo}>
          Undo
        </button>
        <span class="undo-timer" style={{ '--undo': `${seconds}s` }} aria-hidden="true" onAnimationEnd={onExpire} />
      </div>
    </div>
  );
}
