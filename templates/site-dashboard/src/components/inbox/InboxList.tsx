import type { Conversation } from '../../data/conversations.js';
import { Avatar } from '../Avatar.js';

interface InboxListProps {
  readonly conversations: readonly Conversation[];
  readonly selected: string;
  readonly onSelect: (id: string) => void;
}

/** Conversations with the last line and the unread count; the selected one carries aria-current. */
export function InboxList({ conversations, selected, onSelect }: InboxListProps) {
  return (
    <nav class="card" aria-label="Conversations">
      <ul class="list list-interactive inbox-list">
        {conversations.map((item) => (
          <li key={item.id}>
            <button class="list-item w-full text-left" type="button" aria-current={item.id === selected ? 'true' : undefined} onClick={() => onSelect(item.id)}>
              <Avatar name={item.name} size="sm" online={item.online} />
              <span class="list-item-main min-w-0">
                <span class="text-sm font-semibold block">{item.name}</span>
                <span class="text-xs text-subtle block truncate">{item.preview}</span>
              </span>
              {item.unread > 0 ? <span class="badge badge-brand">{item.unread}<span class="sr-only"> unread</span></span> : null}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
