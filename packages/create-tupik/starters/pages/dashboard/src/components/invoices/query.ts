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

const COMPARE: Record<SortKey, (a: Invoice, b: Invoice) => number> = {
  number: (a, b) => a.number.localeCompare(b.number),
  customer: (a, b) => a.customer.localeCompare(b.customer),
  due: (a, b) => a.due.localeCompare(b.due),
  amount: (a, b) => a.amount - b.amount,
};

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
