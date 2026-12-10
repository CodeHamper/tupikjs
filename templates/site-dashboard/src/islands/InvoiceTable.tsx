import { useMemo, useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import type { Invoice } from '../data/invoices.js';
import { EmptyState } from '../components/EmptyState.js';
import { Icon } from '../components/Icon.js';
import { Pagination } from '../components/Pagination.js';
import { UndoToast } from '../components/UndoToast.js';
import { InvoiceRow } from '../components/invoices/InvoiceRow.js';
import { SortHeader } from '../components/invoices/SortHeader.js';
import { TableSkeleton } from '../components/invoices/TableSkeleton.js';
import { queryInvoices } from '../components/invoices/query.js';
import type { SortDirection, SortKey, StatusFilter } from '../components/invoices/query.js';

const PAGE_SIZE = 5;
const COLUMNS = 6;
const FILTERS: readonly { readonly value: StatusFilter; readonly label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'paid', label: 'Paid' },
  { value: 'draft', label: 'Draft' },
];
const STATES = ['data', 'loading', 'empty'] as const;
type ViewState = (typeof STATES)[number];
const STATE_LABEL: Record<ViewState, string> = { data: 'Data', loading: 'Loading', empty: 'Empty' };

interface Pending {
  readonly ids: readonly string[];
}

/**
 * Island: the invoice table. Search, status filter, sorting, row selection, pages, bulk actions, and a delete that
 * can be undone for 8 seconds. The state radio previews the loading and empty states the table must also handle.
 */
export default island('InvoiceTable', function InvoiceTable({ rows }: { readonly rows: readonly Invoice[] }) {
  const [text, setText] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('due');
  const [direction, setDirection] = useState<SortDirection>('ascending');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [removed, setRemoved] = useState<readonly string[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [view, setView] = useState<ViewState>('data');

  const visible = useMemo(
    () => queryInvoices(rows.filter((row) => !removed.includes(row.id)), { text, status, sortKey, direction }),
    [rows, removed, text, status, sortKey, direction],
  );
  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const pageRows = visible.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const pendingRows = rows.filter((row) => pending?.ids.includes(row.id));

  const sortBy = (key: SortKey) => {
    if (key === sortKey) setDirection(direction === 'ascending' ? 'descending' : 'ascending');
    else {
      setSortKey(key);
      setDirection('ascending');
    }
  };
  const toggle = (id: string) => setSelected(selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);
  const deleteSelected = () => {
    setPending({ ids: selected });
    setRemoved([...removed, ...selected]);
    setSelected([]);
  };
  const undo = () => {
    if (!pending) return;
    setRemoved(removed.filter((id) => !pending.ids.includes(id)));
    setPending(null);
  };
  const expire = () => setPending(null);

  return (
    <section class="card" aria-labelledby="invoices-title">
      <div class="card-header flex-wrap">
        <div>
          <h2 class="card-title" id="invoices-title">
            Invoices
          </h2>
          <p class="card-description">{visible.length} shown · sorted by {sortKey === 'due' ? 'due date' : sortKey}</p>
        </div>
        <div class="segmented" role="radiogroup" aria-label="Preview the table state">
          {STATES.map((state) => (
            <label key={state}>
              <input type="radio" name="table-state" checked={view === state} onChange={() => setView(state)} />
              <span>{STATE_LABEL[state]}</span>
            </label>
          ))}
        </div>
      </div>

      <div class="toolbar px-6 pb-3">
        <div class="input-icon">
          <Icon name="search" />
          <input class="input input-sm" type="search" name="q" placeholder="Search by number, customer or email" aria-label="Search invoices" value={text} onInput={(event) => { setText(event.currentTarget.value); setPage(1); }} />
        </div>
        <div class="cluster" role="group" aria-label="Status" style={{ '--gap': '.5rem' }}>
          {FILTERS.map((filter) => (
            <button key={filter.value} class="chip" type="button" aria-pressed={status === filter.value} onClick={() => { setStatus(filter.value); setPage(1); }}>
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      {selected.length > 0 ? (
        <div class="cluster cluster-between px-6 py-3 border-b" role="region" aria-label="Bulk actions">
          <p class="text-sm">{selected.length} selected</p>
          <div class="cluster" style={{ '--gap': '.5rem' }}>
            <button class="btn btn-sm" type="button" onClick={() => setSelected([])}>
              Clear
            </button>
            <button class="btn btn-danger btn-sm" type="button" onClick={deleteSelected}>
              <Icon name="trash" />
              Delete
            </button>
          </div>
        </div>
      ) : null}

      {view === 'empty' ? (
        <EmptyState icon="receipt" title="No invoices yet" text="Create your first invoice and send it by link. Customers can pay in one tap." />
      ) : view === 'data' && visible.length === 0 ? (
        <EmptyState icon="search" title={`Nothing matches "${text}"`} text="Check the spelling, or try a customer name or an invoice number." />
      ) : (
        <div class="table-wrap" aria-busy={view === 'loading' ? 'true' : undefined}>
          <table class="table table-hover">
            <caption class="sr-only">Invoices, sorted by {sortKey}</caption>
            <thead>
              <tr>
                <th scope="col">
                  <span class="sr-only">Select</span>
                </th>
                <SortHeader label="Number" sortKey="number" active={sortKey} direction={direction} onSort={sortBy} />
                <SortHeader label="Customer" sortKey="customer" active={sortKey} direction={direction} onSort={sortBy} />
                <SortHeader label="Due" sortKey="due" active={sortKey} direction={direction} onSort={sortBy} />
                <th scope="col">Status</th>
                <SortHeader label="Amount" sortKey="amount" active={sortKey} direction={direction} align="right" onSort={sortBy} />
              </tr>
            </thead>
            {view === 'loading' ? (
              <TableSkeleton columns={COLUMNS} />
            ) : (
              <tbody>
                {pageRows.map((invoice) => (
                  <InvoiceRow key={invoice.id} invoice={invoice} selection={{ checked: selected.includes(invoice.id), onToggle: () => toggle(invoice.id) }} />
                ))}
              </tbody>
            )}
          </table>
        </div>
      )}

      {view === 'data' && visible.length > 0 ? (
        <div class="card-footer justify-between flex-wrap">
          <p class="text-sm text-muted">
            Showing {(current - 1) * PAGE_SIZE + 1} to {Math.min(current * PAGE_SIZE, visible.length)} of {visible.length}
          </p>
          <Pagination label="Invoice pages" page={current} pageCount={pageCount} onPage={setPage} />
        </div>
      ) : null}

      {pending && pendingRows.length > 0 ? (
        <UndoToast title={`${pendingRows.length} invoice${pendingRows.length === 1 ? '' : 's'} deleted`} text="They stay in the trash for 30 days." seconds={8} onUndo={undo} onExpire={expire} />
      ) : null}
    </section>
  );
});

