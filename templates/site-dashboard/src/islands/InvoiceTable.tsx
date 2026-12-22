import { useMemo, useState } from 'preact/hooks';
import { island } from '@tupik/pages';
import type { Invoice } from '../data/invoices.js';
import { EmptyState } from '../components/EmptyState.js';
import { Icon } from '../components/Icon.js';
import { Pagination } from '../components/Pagination.js';
import { UndoToast } from '../components/UndoToast.js';
import { InvoiceRow } from '../components/invoices/InvoiceRow.js';
import { SortHeader } from '../components/invoices/SortHeader.js';
import { queryInvoices } from '../components/invoices/query.js';
import type { InvoiceFilters, SortDirection, SortKey, StatusFilter } from '../components/invoices/query.js';

const PAGE_SIZE = 5;
const FILTERS: readonly { readonly value: StatusFilter; readonly label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'paid', label: 'Paid' },
  { value: 'draft', label: 'Draft' },
];
interface InvoiceTableProps {
  readonly rows: readonly Invoice[];
  /** Read from the address by the page: the text and status start here, the period is already applied to `rows`. */
  readonly filters: InvoiceFilters;
}

interface Pending {
  readonly ids: readonly string[];
}

/**
 * Island: the invoice table. Search, status filter, sorting, row selection, pages, bulk actions, and a delete that
 * can be undone for 8 seconds. Refresh reads the same period again from /api/invoices: the current rows stay in place,
 * covered, while the answer arrives, and a failure keeps them and offers another try.
 */
export default island('InvoiceTable', function InvoiceTable({ rows: initial, filters }: InvoiceTableProps) {
  const [rows, setRows] = useState(initial);
  const [text, setText] = useState(filters.q);
  const [status, setStatus] = useState<StatusFilter>(filters.status);
  const [sortKey, setSortKey] = useState<SortKey>('due');
  const [direction, setDirection] = useState<SortDirection>('ascending');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [removed, setRemoved] = useState<readonly string[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [load, setLoad] = useState<'idle' | 'busy' | 'failed'>('idle');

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
  const refresh = async () => {
    setLoad('busy');
    try {
      const response = await fetch('/api/invoices?' + new URLSearchParams({ from: filters.from, to: filters.to }).toString(), { headers: { accept: 'application/json' } });
      if (!response.ok) throw new Error(String(response.status));
      setRows((await response.json()) as readonly Invoice[]); // the route cuts and types this answer (src/api.ts)
      setLoad('idle');
    } catch {
      setLoad('failed');
    }
  };
  const clear = () => {
    setText('');
    setStatus('all');
  };

  return (
    <section class="card" aria-labelledby="invoices-title">
      <div class="card-header flex-wrap">
        <div>
          <h2 class="card-title" id="invoices-title">
            Invoices
          </h2>
          <p class="card-description">{visible.length} shown · sorted by {sortKey === 'due' ? 'due date' : sortKey}</p>
        </div>
        <button class="btn btn-sm" type="button" onClick={refresh} aria-disabled={load === 'busy'}>
          <Icon name="refresh" />
          Refresh
        </button>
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

      {load === 'failed' ? (
        <div class="px-6 pt-4">
          <div class="alert alert-danger" role="alert">
            <Icon name="alert-octagon" />
            <div>
              <p class="alert-title">The list could not be refreshed</p>
              <p class="alert-body">The rows below are from the last time it worked. Check your connection and press Refresh again.</p>
            </div>
          </div>
        </div>
      ) : null}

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

      {rows.length === 0 ? (
        <EmptyState icon="receipt" title="No invoices due in this period" text="Choose other dates, or clear the period to see every invoice." actions={<a class="btn" href="/invoices">Clear the period</a>} />
      ) : visible.length === 0 ? (
        <EmptyState icon="search" title={text.trim() === '' ? 'No invoices with this status' : `Nothing matches "${text.trim()}"`} text="Try a customer name, an invoice number or another status." actions={<button class="btn" type="button" onClick={clear}>Clear search and status</button>} />
      ) : (
        <div class="loading-region" aria-busy={load === 'busy'}>
          <div class="table-wrap" tabIndex={0} role="group" aria-label="Invoices table" inert={load === 'busy'}>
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
              <tbody>
                {pageRows.map((invoice) => (
                  <InvoiceRow key={invoice.id} invoice={invoice} selection={{ checked: selected.includes(invoice.id), onToggle: () => toggle(invoice.id) }} />
                ))}
              </tbody>
            </table>
          </div>
          {load === 'busy' ? (
            <div class="loading loading-overlay" role="status">
              Refreshing the invoices…
            </div>
          ) : null}
        </div>
      )}

      {visible.length > 0 ? (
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
