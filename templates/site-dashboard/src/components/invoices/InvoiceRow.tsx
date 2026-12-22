import type { Invoice } from '../../data/invoices.js';
import { formatDate, formatMoney } from '../../format.js';
import { Avatar } from '../Avatar.js';
import { InvoiceStatusBadge } from '../StatusBadge.js';

interface InvoiceRowProps {
  readonly invoice: Invoice;
  /** Present on the table with bulk actions; absent in the overview. */
  readonly selection?: { readonly checked: boolean; readonly onToggle: () => void };
}

export function InvoiceRow({ invoice, selection }: InvoiceRowProps) {
  return (
    <tr aria-selected={selection ? selection.checked : undefined}>
      {selection ? (
        <td>
          <input class="checkbox" type="checkbox" checked={selection.checked} onChange={selection.onToggle} aria-label={`Select ${invoice.number}`} />
        </td>
      ) : null}
      <td class="tabular-nums whitespace-nowrap">{invoice.number}</td>
      <td>
        <div class="person">
          <Avatar name={invoice.customer} size="sm" tone="neutral" />
          <span class="min-w-0">
            <span class="person-name block">{invoice.customer}</span>
            {/* On a phone the status and amount columns are off to the side, so the row says them here. */}
            <span class="person-meta block sm:hidden">
              {formatMoney(invoice.amount)} · {invoice.status}
            </span>
            {selection ? <span class="person-meta hidden sm:block">{invoice.email}</span> : null}
          </span>
        </div>
      </td>
      <td class="whitespace-nowrap">{formatDate(invoice.due)}</td>
      <td>
        <InvoiceStatusBadge status={invoice.status} />
      </td>
      <td class="text-right num">{formatMoney(invoice.amount)}</td>
    </tr>
  );
}
