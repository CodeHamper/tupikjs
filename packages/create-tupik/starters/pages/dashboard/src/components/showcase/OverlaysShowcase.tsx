import { Icon } from '../Icon.js';
import { Panel } from '../Panel.js';

/** modal.css (dialog.modal, modal-sm/lg, modal-header/body/footer, drawer, popover) and ui.js (data-open, data-close). */
export function OverlaysShowcase() {
  return (
    <div class="stack stack-lg">
      <Panel id="modal-title" title="Dialogs and drawers" description="modal.css: dialog.modal with modal-sm and modal-lg, modal-header, modal-body, modal-footer; .drawer slides in from the side (drawer-start from the start side, as the phone menu) and .sheet from the bottom. command.css: modal command, with data-command and data-hotkey.">
        <div class="cluster">
          <button class="btn" type="button" data-open="demo-modal">
            Open a dialog
          </button>
          <button class="btn" type="button" data-open="demo-modal-lg">
            Open a large dialog
          </button>
          <button class="btn" type="button" data-open="demo-drawer">
            Open a drawer
          </button>
          <button class="btn" type="button" data-open="demo-sheet">
            Open a sheet
          </button>
          <button class="btn" type="button" data-open="command-menu">
            Open the command palette
          </button>
        </div>
        <dialog id="demo-modal" class="modal modal-sm" aria-labelledby="demo-modal-title">
          <div class="modal-header">
            <h3 class="modal-title" id="demo-modal-title">
              Delete this invoice?
            </h3>
          </div>
          <div class="modal-body">
            <p class="modal-description">INV-1046 will move to the trash for 30 days.</p>
          </div>
          <div class="modal-footer">
            <button class="btn" type="button" data-close="">
              Cancel
            </button>
            <button class="btn btn-danger" type="button" data-close="">
              Delete
            </button>
          </div>
        </dialog>
        <dialog id="demo-modal-lg" class="modal modal-lg" aria-labelledby="demo-modal-lg-title">
          <div class="modal-header">
            <h3 class="modal-title" id="demo-modal-lg-title">
              Share the report
            </h3>
            <button class="btn btn-ghost btn-icon" type="button" data-close="" aria-label="Close">
              <Icon name="x" />
            </button>
          </div>
          <div class="modal-body stack">
            <p class="modal-description">Anyone with the link can view the report. Nothing can be edited.</p>
            <div class="input-group">
              <input class="input" type="text" readOnly value="https://app.example.com/r/q1-2026" aria-label="Report link" />
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-primary" type="button" data-close="">
              Done
            </button>
          </div>
        </dialog>
        <dialog id="demo-drawer" class="modal drawer" aria-labelledby="demo-drawer-title">
          <div class="modal-header">
            <h3 class="modal-title" id="demo-drawer-title">
              Filters
            </h3>
            <button class="btn btn-ghost btn-icon" type="button" data-close="" aria-label="Close filters">
              <Icon name="x" />
            </button>
          </div>
          <div class="modal-body stack">
            <p class="modal-description">Drawers hold secondary detail without leaving the page.</p>
          </div>
        </dialog>
        <dialog id="demo-sheet" class="modal sheet" aria-labelledby="demo-sheet-title">
          <div class="modal-header">
            <h3 class="modal-title" id="demo-sheet-title">
              Send the invoice by
            </h3>
            <button class="btn btn-ghost btn-icon" type="button" data-close="" aria-label="Close options">
              <Icon name="x" />
            </button>
          </div>
          <div class="modal-body stack stack-sm">
            <button class="btn btn-block" type="button" data-close="">
              Email
            </button>
            <button class="btn btn-block" type="button" data-close="">
              Payment link
            </button>
          </div>
        </dialog>
      </Panel>

      <Panel id="popover-title" title="Popover" description="modal.css: .popover with the native popover attribute; the button toggles it.">
        <button class="btn btn-sm" type="button" popovertarget="demo-popover">
          Show a popover
        </button>
        <div id="demo-popover" class="popover" popover="auto">
          <p class="text-sm font-semibold">Quick tip</p>
          <p class="text-sm text-muted">Press Ctrl K to search pages, actions and customers from anywhere.</p>
        </div>
      </Panel>
    </div>
  );
}
