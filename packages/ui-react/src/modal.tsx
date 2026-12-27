import { useId, useReducer, useRef, type ComponentPropsWithoutRef, type ReactElement, type ReactNode, type SyntheticEvent } from 'react';
import { classes, useBrowserLayoutEffect, type ElementRef } from './internal.js';
import { useTupikUiScripts } from './scripts.js';

export interface ModalProps extends Omit<ComponentPropsWithoutRef<'dialog'>, 'open' | 'title' | 'onClose' | 'autoFocus'> {
  /** Whether the dialog is open. The prop decides: a dialog closed by the person opens again if it stays `true`. */
  readonly open: boolean;
  /**
   * The person closed the dialog: Esc, the backdrop, a `data-close` button or `<form method="dialog">`. Set `open` to `false`
   * here. `returnValue` is the value of that button. Closing through the prop does not call it.
   */
  readonly onClose: (returnValue: string) => void;
  /** Without a title there is no header: give the dialog an `aria-label`. */
  readonly title?: ReactNode;
  readonly description?: ReactNode;
  /** Buttons of the `.modal-footer`: Cancel first, then the main action. */
  readonly footer?: ReactNode;
  /** The element that gets the focus on opening: a ref, or a selector inside the dialog. The same as `data-autofocus` on it. */
  readonly autofocus?: string | ElementRef<HTMLElement> | undefined;
  /** The dialog confirms something destructive: the focus starts on Cancel (`data-confirm`). */
  readonly confirm?: boolean | undefined;
  /** Name of the × button. Default: `Close`. */
  readonly closeLabel?: string | undefined;
}

/**
 * `<dialog class="modal">` controlled by `open`. The browser holds the focus inside and `@tupik/ui/js` places it, gives it
 * back and closes on the backdrop. Drawers and sheets are classes: `className="drawer"`. The server renders it closed.
 */
export function Modal({ open, onClose, title, description, footer, autofocus, confirm = false, closeLabel = 'Close', className, children, ...rest }: ModalProps): ReactElement {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [refused, reopen] = useReducer((count: number) => count + 1, 0);
  // The × and the backdrop belong to the script.
  useTupikUiScripts();

  useBrowserLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog || dialog.open === open) return;
    if (!open) return dialog.close();
    if (autofocus) {
      const field = typeof autofocus === 'string' ? dialog.querySelector(autofocus) : autofocus.current;
      field?.setAttribute('data-autofocus', '');
    }
    dialog.showModal();
    // `autofocus` counts only at the moment of opening.
  }, [open, refused]);

  // Closed before it leaves the page, so the browser gives the focus back.
  useBrowserLayoutEffect(() => {
    const dialog = ref.current;
    return () => {
      if (dialog?.open) dialog.close();
    };
  }, []);

  const closed = (event: SyntheticEvent<HTMLDialogElement>): void => {
    const dialog = event.currentTarget;
    // The event comes later than the closing: by then the dialog may be open again, or closed by the prop.
    if (event.target !== dialog || dialog.open || !open) return;
    onClose(dialog.returnValue);
    reopen();
  };

  const titled = title !== undefined && title !== null;
  const described = description !== undefined && description !== null;
  return (
    <dialog
      aria-labelledby={titled && rest['aria-label'] === undefined ? `${id}title` : undefined}
      aria-describedby={described ? `${id}description` : undefined}
      {...rest}
      ref={ref}
      className={classes('modal', className)}
      data-confirm={confirm ? '' : undefined}
      onClose={closed}
    >
      {(titled || described) && (
        <div className="modal-header">
          <div>
            {titled && <h2 className="modal-title" id={`${id}title`}>{title}</h2>}
            {described && <p className="modal-description" id={`${id}description`}>{description}</p>}
          </div>
          <button className="close" type="button" data-close="" aria-label={closeLabel}>
            <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
      )}
      {children !== undefined && children !== null && <div className="modal-body">{children}</div>}
      {footer !== undefined && footer !== null && <div className="modal-footer">{footer}</div>}
    </dialog>
  );
}

export interface ConfirmDialogProps extends Omit<ModalProps, 'confirm' | 'footer' | 'autofocus' | 'title'> {
  readonly title: ReactNode;
  /** The person confirmed. The dialog stays open until `open` changes, so a request can run first. */
  readonly onConfirm: () => void;
  /** Say what happens: "Delete customer". */
  readonly confirmLabel: ReactNode;
  /** Default: `Cancel`. */
  readonly cancelLabel?: ReactNode;
  /** `danger` (the default) or `primary`, for an action that destroys nothing. */
  readonly tone?: 'danger' | 'primary' | undefined;
  /** The action is running: the button is off and says so to screen readers. */
  readonly busy?: boolean | undefined;
}

/** A small modal that asks before a destructive action. The focus starts on Cancel. */
export function ConfirmDialog({ onConfirm, confirmLabel, cancelLabel = 'Cancel', tone = 'danger', busy = false, className, ...modal }: ConfirmDialogProps): ReactElement {
  return (
    <Modal
      {...modal}
      confirm
      className={classes('modal-sm', className)}
      footer={
        <>
          <button className="btn" type="button" data-close="">{cancelLabel}</button>
          <button className={`btn btn-${tone}`} type="button" data-confirm="" disabled={busy} aria-busy={busy || undefined} onClick={() => onConfirm()}>
            {confirmLabel}
          </button>
        </>
      }
    />
  );
}
