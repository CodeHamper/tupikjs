import type { Notification } from '../data/notifications.js';
import { Avatar } from './Avatar.js';

/** One notification row, shared by the topbar menu and the inbox center. */
export function NotificationItem({ item }: { readonly item: Notification }) {
  return (
    <li class="list-item" data-unread={item.unread ? '' : undefined}>
      <Avatar name={item.actor} size="sm" tone={item.actor === 'System' ? 'neutral' : 'default'} />
      <div class="list-item-main">
        <p class="text-sm">
          {item.unread ? <span class="sr-only">Unread: </span> : null}
          <strong>{item.actor}</strong> {item.text}
        </p>
        <p class="text-xs text-subtle mt-1">
          {item.when} · {item.topic}
        </p>
      </div>
    </li>
  );
}
