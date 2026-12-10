import { formatMoney } from '../../format.js';
import { Panel } from '../Panel.js';
import { PLAN_INVOICES } from '../../data/settings.js';
import ToastButton from '../../islands/ToastButton.js';

/** Billing tab: the card on file, the plan seats and the past invoices of the subscription. */
export function BillingPanel() {
  return (
    <div class="stack stack-lg">
      <Panel id="payment-title" title="Payment method" description="Charged on the 4th of each month.">
        <div class="list list-padded">
          <div class="list-item">
            <div class="list-item-main">
              <p class="font-semibold text-sm">Visa ending in 4242</p>
              <p class="text-sm text-muted">Expires 08/2028</p>
            </div>
            <ToastButton label="Replace card" message="Card form opens here in the real app" tone="neutral" />
          </div>
        </div>
      </Panel>
      <Panel id="past-title" title="Past invoices" description="Every charge for the Growth plan, as PDF.">
        <ul class="list list-padded">
          {PLAN_INVOICES.map((invoice) => (
            <li class="list-item" key={invoice.id}>
              <div class="list-item-main">
                <p class="font-semibold text-sm">{invoice.month}</p>
                <p class="text-sm text-muted num">
                  {formatMoney(invoice.amount)} · {invoice.status}
                </p>
              </div>
              <ToastButton label="Download" message={`${invoice.month} PDF downloaded`} tone="neutral" />
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
