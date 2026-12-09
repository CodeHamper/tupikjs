import { NOTIFICATIONS } from '../data/notifications.js';
import { Icon } from './Icon.js';
import { NotificationItem } from './NotificationItem.js';
import ToastButton from '../islands/ToastButton.js';

/** Bell with the unread count; the menu lists the latest unread items and links to the inbox. */
export function NotificationsMenu() {
  const unread = NOTIFICATIONS.filter((item) => item.unread);
  return (
    <details class="dropdown dropdown-end">
      <summary class="btn btn-ghost btn-icon" aria-label={`Notifications, ${unread.length} new`}>
        <span class="indicator">
          <Icon name="bell" />
          <span class="indicator-count">{unread.length}</span>
        </span>
      </summary>
      <div class="dropdown-menu">
        <div class="card-header px-3">
          <p class="card-title">Notifications</p>
          <ToastButton label="Mark all as read" message="All notifications marked as read" tone="neutral" />
        </div>
        <ul class="list notification-list">
          {unread.slice(0, 3).map((item) => (
            <NotificationItem key={item.id} item={item} />
          ))}
        </ul>
        <div class="menu-divider" />
        <a class="menu-item" href="/inbox">
          <Icon name="inbox" />
          Open the inbox
        </a>
      </div>
    </details>
  );
}
