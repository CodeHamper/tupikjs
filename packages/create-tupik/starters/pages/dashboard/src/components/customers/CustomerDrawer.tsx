import type { Customer } from '../../data/customers.js';
import { formatDate, formatMoney } from '../../format.js';
import { Avatar } from '../Avatar.js';
import { Icon } from '../Icon.js';
import { CustomerStatusBadge } from '../StatusBadge.js';

/** Detail drawer (native dialog, opened by ui.js through data-open). Each customer has its own drawer. */
export function CustomerDrawer({ customer }: { readonly customer: Customer }) {
  const id = `customer-drawer-${customer.id}`;
  return (
    <dialog id={id} class="modal drawer" aria-labelledby={`${id}-title`}>
      <div class="modal-header">
        <div class="person">
          <Avatar name={customer.name} size="lg" />
          <div class="min-w-0">
            <h2 class="modal-title" id={`${id}-title`}>
              {customer.name}
            </h2>
            <p class="modal-description">{customer.segment}</p>
          </div>
        </div>
        <button class="btn btn-ghost btn-icon" type="button" data-close="" aria-label="Close customer details">
          <Icon name="x" />
        </button>
      </div>
      <div class="modal-body stack">
        <CustomerStatusBadge status={customer.status} />
        <dl class="dl">
          <div>
            <dt class="text-subtle">Email</dt>
            <dd>{customer.email}</dd>
          </div>
          <div>
            <dt class="text-subtle">Phone</dt>
            <dd>{customer.phone}</dd>
          </div>
          <div>
            <dt class="text-subtle">Customer since</dt>
            <dd>{formatDate(customer.since)}</dd>
          </div>
          <div>
            <dt class="text-subtle">Last order</dt>
            <dd>{formatDate(customer.lastOrder)}</dd>
          </div>
          <div>
            <dt class="text-subtle">Total spent</dt>
            <dd class="num">{formatMoney(customer.totalSpent)}</dd>
          </div>
        </dl>
      </div>
      <div class="modal-footer">
        <button class="btn" type="button" data-close="">
          Close
        </button>
        <a class="btn btn-primary" href={`mailto:${customer.email}`}>
          Email customer
        </a>
      </div>
    </dialog>
  );
}
