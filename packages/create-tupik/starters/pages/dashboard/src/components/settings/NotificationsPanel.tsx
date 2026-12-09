import { NOTIFICATION_CHOICES } from '../../data/settings.js';
import { Panel } from '../Panel.js';

/** Notifications tab: one switch per kind of alert. Switches are native checkboxes, so they work without script. */
export function NotificationsPanel() {
  return (
    <Panel id="notify-title" title="Notifications" description="Choose what needs your attention, and where.">
      <div class="list list-padded">
        {NOTIFICATION_CHOICES.map((choice) => (
          <div class="list-item" key={choice.id}>
            <div class="list-item-main">
              <p class="font-semibold text-sm">{choice.title}</p>
              <p class="text-sm text-muted">{choice.text}</p>
            </div>
            <input class="switch" type="checkbox" checked={choice.on} aria-label={`Email for ${choice.title.toLowerCase()}`} />
          </div>
        ))}
      </div>
    </Panel>
  );
}
