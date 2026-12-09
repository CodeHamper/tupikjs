import { Icon } from '../Icon.js';
import ToastButton from '../../islands/ToastButton.js';

/** Warning above the overview stats: the invoices due today, with the two next actions. */
export function DueAlert({ count }: { readonly count: number }) {
  return (
    <div class="alert alert-warning mb-6" role="status">
      <Icon name="alert-triangle" />
      <div>
        <p class="alert-title">
          {count} invoices are due today
        </p>
        <p class="alert-body">Customers already got the first reminder. Send a second notice now if you want.</p>
        <div class="alert-actions">
          <a href="/invoices">View invoices</a>
          <ToastButton label="Send reminders" message="Second reminder sent to 3 customers" />
        </div>
      </div>
    </div>
  );
}
