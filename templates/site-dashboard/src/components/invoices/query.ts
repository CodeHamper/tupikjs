import type { Invoice, InvoiceStatus } from '../../data/invoices.js';

export type SortKey = 'number' | 'customer' | 'due' | 'amount';
export type SortDirection = 'ascending' | 'descending';
export type StatusFilter = 'all' | InvoiceStatus;

interface InvoiceQuery {
  readonly text: string;
  readonly status: StatusFilter;
  readonly sortKey: SortKey;
  readonly direction: SortDirection;
}

/** The part of the list kept in the address, so a filtered list can be linked, reloaded and opened from the palette. */
export interface InvoiceFilters {
  readonly q: string;
  readonly status: StatusFilter;
  /** First and last due date as YYYY-MM-DD; '' leaves that end open. */
  readonly from: string;
  readonly to: string;
}

const STATUSES: readonly StatusFilter[] = ['all', 'open', 'overdue', 'paid', 'draft'];

const COMPARE: Record<SortKey, (a: Invoice, b: Invoice) => number> = {
  number: (a, b) => a.number.localeCompare(b.number),
  customer: (a, b) => a.customer.localeCompare(b.customer),
  due: (a, b) => a.due.localeCompare(b.due),
  amount: (a, b) => a.amount - b.amount,
};

function isDate(value: string): boolean {
  const time = Date.parse(value + 'T00:00:00Z');
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

/** Filters from the query string. Anything unknown counts as "no filter", so an old or edited link still opens the list. */
export function readFilters(search: URLSearchParams): InvoiceFilters {
  const date = (name: string): string => {
    const value = search.get(name) ?? '';
    return isDate(value) ? value : '';
  };
  const [from, to] = [date('from'), date('to')];
  const swapped = from !== '' && to !== '' && from > to;
  return {
    q: (search.get('q') ?? '').slice(0, 80),
    status: STATUSES.find((status) => status === search.get('status')) ?? 'all',
    from: swapped ? to : from,
    to: swapped ? from : to,
  };
}

/** Invoices due inside the period, both ends included. */
export function inPeriod(rows: readonly Invoice[], { from, to }: Pick<InvoiceFilters, 'from' | 'to'>): Invoice[] {
  return rows.filter((row) => (from === '' || row.due >= from) && (to === '' || row.due <= to));
}

/** Filter by status and text, then sort. Pure, so the table island and the tests share it. */
export function queryInvoices(rows: readonly Invoice[], query: InvoiceQuery): readonly Invoice[] {
  const needle = query.text.trim().toLocaleLowerCase('en-US');
  const sign = query.direction === 'ascending' ? 1 : -1;
  return rows
    .filter((row) => query.status === 'all' || row.status === query.status)
    .filter((row) => needle === '' || `${row.number} ${row.customer} ${row.email}`.toLocaleLowerCase('en-US').includes(needle))
    .slice()
    .sort((a, b) => sign * COMPARE[query.sortKey](a, b));
}
