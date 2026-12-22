import { Icon } from '../Icon.js';
import { Panel } from '../Panel.js';

const NOTES = [
  { title: 'Reminders', text: 'Three days before the due date, then every Monday until it is paid.' },
  { title: 'Late fee', text: '1.5% per month on the open balance, from the day after the due date.' },
  { title: 'Split payments', text: 'Up to four parts, each with its own due date and payment link.' },
  { title: 'Receipts', text: 'Sent by email as soon as the bank confirms the payment.' },
] as const;

/** date.css, tree.css, resizable.css, carousel.css and loading.css: plain HTML that works alone; ui.js adds the behavior. */
export function AppShowcase() {
  return (
    <div class="stack stack-lg">
      <Panel id="date-title" title="Date field" description="date.css: date-field with data-date-field over a native date input. data-disabled-days blocks weekdays; min and max set the limits.">
        <div class="field max-w-xs">
          <label class="label" for="demo-date">
            Payment date
          </label>
          <div class="date-field" data-date-field="" data-disabled-days="0,6">
            <input id="demo-date" class="input" type="date" value="2026-03-30" />
          </div>
          <p class="hint">Weekends are blocked.</p>
        </div>
      </Panel>

      <Panel id="resizable-title" title="Tree and resizable panels" description="tree.css: nested lists with data-tree. resizable.css: resizable, resizable-pane and resizable-handle; drag the divider or use the arrow keys.">
        <div class="resizable" data-resizable="" data-min="25" data-max="60" style={{ '--pane': '40%' }}>
          <div class="resizable-pane" id="demo-files">
            <ul class="tree" data-tree="" aria-label="Files of the workspace">
              <li data-value="contracts" data-expanded="true">
                <span class="tree-item">Contracts</span>
                <ul>
                  <li data-value="2026" data-expanded="true">
                    <span class="tree-item">2026</span>
                    <ul>
                      <li data-value="casa-brisa">
                        <span class="tree-item">casa-brisa.pdf</span>
                      </li>
                      <li data-value="rota-certa">
                        <span class="tree-item">rota-certa.pdf</span>
                      </li>
                    </ul>
                  </li>
                </ul>
              </li>
              <li data-value="statements" data-expanded="false">
                <span class="tree-item">Bank statements</span>
                <ul>
                  <li data-value="february">
                    <span class="tree-item">february.csv</span>
                  </li>
                </ul>
              </li>
            </ul>
          </div>
          <div class="resizable-handle" role="separator" aria-controls="demo-files" aria-label="Resize the file list" />
          <div class="resizable-pane px-4">
            <p class="font-semibold text-sm">casa-brisa.pdf</p>
            <p class="text-sm text-muted mt-1">Supplier contract, signed on February 9, 2026. Renews every year.</p>
          </div>
        </div>
      </Panel>

      <Panel id="carousel-title" title="Carousel" description="carousel.css: carousel-track scrolls on its own; the buttons and the count come from ui.js. For items people may skip, never on a timer.">
        <section class="carousel" data-carousel="" aria-label="Billing rules" style={{ '--slide': 'min(18rem, 85%)' }}>
          <ul class="carousel-track list-none p-0" tabIndex={0} aria-label="Billing rules">
            {NOTES.map((note) => (
              <li key={note.title} class="card card-muted">
                <div class="card-body stack stack-xs">
                  <p class="font-semibold text-sm">{note.title}</p>
                  <p class="text-sm text-muted">{note.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <div class="carousel-controls">
            <p class="carousel-status" aria-live="polite" />
            <button class="btn btn-icon" type="button" data-carousel-step="-1" aria-label="Previous rule">
              <Icon name="chevron-left" />
            </button>
            <button class="btn btn-icon" type="button" data-carousel-step="1" aria-label="Next rule">
              <Icon name="chevron-right" />
            </button>
          </div>
        </section>
      </Panel>

      <Panel id="loading-title" title="Loading" description="loading.css: loading for a region with no known shape, loading-inline in a line, loading-overlay over content being refreshed, and loading-bar on the top edge.">
        <div class="grid gap-6 sm:grid-cols-2">
          <div class="loading" role="status">
            Loading the statement…
          </div>
          <div class="loading-region card card-flat" aria-busy="true">
            <div class="loading-bar loading-bar-local" role="progressbar" aria-label="Loading the balance" />
            <div class="card-body stack stack-xs">
              <p class="text-sm text-muted">Balance</p>
              <p class="font-semibold">$41,215.00</p>
              <p class="loading loading-inline" role="status">
                Checking new entries…
              </p>
            </div>
          </div>
        </div>
      </Panel>
    </div>
  );
}
