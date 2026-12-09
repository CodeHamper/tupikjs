import type { Customer } from '../../data/customers.js';
import { formatMoney } from '../../format.js';
import { Avatar } from '../Avatar.js';
import { CustomerStatusBadge } from '../StatusBadge.js';

/** Customer summary card; the button opens the detail drawer with the same id. */
export function CustomerCard({ customer }: { readonly customer: Customer }) {
  return (
    <article class="card card-interactive" aria-labelledby={`customer-${customer.id}`}>
      <div class="card-body stack stack-sm">
        <div class="cluster cluster-between">
          <Avatar name={customer.name} size="lg" tone={customer.status === 'overdue' ? 'accent' : 'default'} />
          <CustomerStatusBadge status={customer.status} />
        </div>
        <div class="stack stack-xs">
          <h2 class="card-title" id={`customer-${customer.id}`}>
            {customer.name}
          </h2>
          <p class="text-sm text-muted">
            {customer.segment} · {customer.city}
          </p>
        </div>
        <dl class="dl text-sm">
          <div>
            <dt class="text-subtle">Total spent</dt>
            <dd class="num font-semibold">{formatMoney(customer.totalSpent)}</dd>
          </div>
          <div>
            <dt class="text-subtle">Open invoices</dt>
            <dd class="num font-semibold">{customer.openInvoices}</dd>
          </div>
        </dl>
        <button class="btn btn-sm btn-block" type="button" data-open={`customer-drawer-${customer.id}`}>
          View customer
        </button>
      </div>
    </article>
  );
}
