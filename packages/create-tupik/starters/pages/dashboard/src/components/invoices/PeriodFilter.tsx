import { formatDate } from '../../format.js';
import { Icon } from '../Icon.js';
import type { InvoiceFilters } from './query.js';

interface PeriodFilterProps {
  readonly filters: InvoiceFilters;
}

/** Two native date inputs; ui.js adds the calendar. `prefix` keeps the ids apart: the form is on the page and in the sheet. */
function PeriodFields({ filters, prefix }: PeriodFilterProps & { readonly prefix: string }) {
  return (
    <>
      {filters.status === 'all' ? null : <input type="hidden" name="status" value={filters.status} />}
      {filters.q === '' ? null : <input type="hidden" name="q" value={filters.q} />}
      <div class="field">
        <label class="label" for={`${prefix}-from`}>
          Due from
        </label>
        <div class="date-field" data-date-field="">
          <input id={`${prefix}-from`} class="input" type="date" name="from" value={filters.from} />
        </div>
      </div>
      <div class="field">
        <label class="label" for={`${prefix}-to`}>
          Due until
        </label>
        <div class="date-field" data-date-field="">
          <input id={`${prefix}-to`} class="input" type="date" name="to" value={filters.to} />
        </div>
      </div>
    </>
  );
}

function periodLabel({ from, to }: InvoiceFilters): string {
  if (from === '') return `Due until ${formatDate(to)}`;
  if (to === '') return `Due from ${formatDate(from)}`;
  return `Due ${formatDate(from)} to ${formatDate(to)}`;
}

/** Due date filter: a GET form, so the period lives in the address and works without script. A sheet holds it on phones. */
export function PeriodFilter({ filters }: PeriodFilterProps) {
  const active = filters.from !== '' || filters.to !== '';
  return (
    <div class="stack stack-sm mb-6">
      <form class="db-period hidden md:flex" action="/invoices" method="get" aria-label="Filter by due date">
        <PeriodFields filters={filters} prefix="period" />
        <button class="btn" type="submit">
          Apply
        </button>
      </form>
      <button class="btn btn-block md:hidden" type="button" data-open="period-sheet">
        <Icon name="calendar" />
        Filter by due date
      </button>
      {active ? (
        <p class="cluster text-sm" style={{ '--gap': '.75rem' }}>
          <span class="badge badge-brand">{periodLabel(filters)}</span>
          <a href="/invoices">Clear the period</a>
        </p>
      ) : null}
      <dialog id="period-sheet" class="modal sheet" aria-labelledby="period-sheet-title">
        <div class="modal-header">
          <h2 class="modal-title" id="period-sheet-title">
            Filter by due date
          </h2>
          <button class="btn btn-ghost btn-icon" type="button" data-close="" aria-label="Close filters">
            <Icon name="x" />
          </button>
        </div>
        <form id="period-form" class="modal-body stack" action="/invoices" method="get">
          <PeriodFields filters={filters} prefix="sheet" />
        </form>
        <div class="modal-footer">
          <a class="btn" href="/invoices">
            Clear
          </a>
          <button class="btn btn-primary" type="submit" form="period-form">
            Show invoices
          </button>
        </div>
      </dialog>
    </div>
  );
}
