import type { ActivityEntry } from '../data/activity.js';
import type { IconName } from '../data/icons.js';
import { Avatar } from './Avatar.js';
import { Icon } from './Icon.js';

// Entries without a person (a payment, a file) show an icon box; the others show the actor's avatar.
const ICON_FOR: Partial<Record<ActivityEntry['kind'], IconName>> = { payment: 'check-circle', file: 'paperclip' };

/** Team activity as a feed: the actor or the event icon, the sentence, and when it happened. */
export function ActivityFeed({ entries }: { readonly entries: readonly ActivityEntry[] }) {
  return (
    <ol class="feed">
      {entries.map((entry) => {
        const icon = ICON_FOR[entry.kind];
        return (
          <li key={entry.id}>
            {icon ? (
              <span class="icon-box" aria-hidden="true">
                <Icon name={icon} />
              </span>
            ) : (
              <Avatar name={entry.actor} size="sm" />
            )}
            <div class="stack stack-xs">
              <p>
                <strong>{entry.actor}</strong> {entry.text}
              </p>
              <p class="text-xs text-subtle">{entry.when}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
