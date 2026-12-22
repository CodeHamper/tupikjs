import { INVOICES } from '../../data/invoices.js';
import { formatMoney } from '../../format.js';
import { Icon } from '../Icon.js';
import ToastButton from '../../islands/ToastButton.js';

/** Warning above the overview stats: the overdue invoices and their total, with the two next actions. */
export function DueAlert() {
  const overdue = INVOICES.filter((invoice) => invoice.status === 'overdue');
  if (overdue.length === 0) return null;
  const total = overdue.reduce((sum, invoice) => sum + invoice.amount, 0);
  return (
    <div class="alert alert-warning mb-6" role="status">
      <Icon name="alert-triangle" />
      <div>
        <p class="alert-title">
          {overdue.length} overdue {overdue.length === 1 ? 'invoice' : 'invoices'}, {formatMoney(total)} in total
        </p>
        <p class="alert-body">These customers already got the first reminder. You can send a second one now.</p>
        <div class="alert-actions">
          <a href="/invoices?status=overdue">View overdue invoices</a>
          <ToastButton label="Send reminders" message="Second reminder sent" />
        </div>
      </div>
    </div>
  );
}
