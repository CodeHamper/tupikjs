import { NOTIFICATIONS } from '../../data/notifications.js';
import ToastButton from '../../islands/ToastButton.js';
import { NotificationItem } from '../NotificationItem.js';

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
] as const;

/** Notification center for the inbox: two tabs (ui.js switches them with data-tabs), mark-all, and the list. */
export function NotificationCenter() {
  const unread = NOTIFICATIONS.filter((item) => item.unread);
  const lists = { all: NOTIFICATIONS, unread };
  return (
    <section class="card" aria-labelledby="notification-center-title" data-tabs>
      <div class="card-header">
        <h2 class="card-title" id="notification-center-title">
          Notifications
        </h2>
        <ToastButton label="Mark all as read" message="All notifications marked as read" tone="neutral" />
      </div>
      <div class="tabs px-6" role="tablist" aria-label="Filter notifications">
        {TABS.map((tab, index) => (
          <button key={tab.id} class="tab" type="button" role="tab" id={`notif-${tab.id}-tab`} aria-controls={`notif-${tab.id}`} aria-selected={index === 0}>
            {tab.label}
            {tab.id === 'unread' ? <span class="badge badge-brand">{unread.length}</span> : null}
          </button>
        ))}
      </div>
      {TABS.map((tab, index) => (
        <div key={tab.id} class="pt-0" role="tabpanel" id={`notif-${tab.id}`} aria-labelledby={`notif-${tab.id}-tab`} hidden={index !== 0}>
          <ul class="list notification-list">
            {lists[tab.id].map((item) => (
              <NotificationItem key={item.id} item={item} />
            ))}
          </ul>
        </div>
      ))}
      <div class="card-footer justify-between">
        <p class="text-xs text-subtle">Older notifications are cleared after 90 days.</p>
        <a class="btn btn-ghost btn-sm" href="/settings">
          Settings
        </a>
      </div>
    </section>
  );
}
