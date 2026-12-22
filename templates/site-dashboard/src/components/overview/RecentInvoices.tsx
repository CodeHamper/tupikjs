import { INVOICES } from '../../data/invoices.js';
import { InvoiceRow } from '../invoices/InvoiceRow.js';

/** The five latest invoices as a read-only table (the full table with bulk actions lives on /invoices). */
export function RecentInvoices() {
  return (
    <div class="table-wrap" tabIndex={0} role="group" aria-label="Recent invoices table">
      <table class="table table-hover">
        <caption class="sr-only">Five most recent invoices</caption>
        <thead>
          <tr>
            <th scope="col">Number</th>
            <th scope="col">Customer</th>
            <th scope="col">Due</th>
            <th scope="col">Status</th>
            <th scope="col" class="text-right">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {INVOICES.slice(0, 5).map((invoice) => (
            <InvoiceRow key={invoice.id} invoice={invoice} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
