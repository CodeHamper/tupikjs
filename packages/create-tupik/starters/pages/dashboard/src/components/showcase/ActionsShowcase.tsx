import { Avatar } from '../Avatar.js';
import { Badge } from '../Badge.js';
import { Icon } from '../Icon.js';
import { Panel } from '../Panel.js';

/** Covers alert-free feedback markers: buttons (button.css), badges (badge.css), avatars (avatar.css), chips (picks.css). */
export function ActionsShowcase() {
  return (
    <div class="stack stack-lg">
      <Panel id="buttons-title" title="Buttons" description="button.css: btn, the variants, the sizes, btn-icon, btn-block, btn-group, btn-pill, btn-shine.">
        <div class="stack">
          <div class="cluster">
            <button class="btn btn-primary" type="button">Primary</button>
            <button class="btn btn-secondary" type="button">Secondary</button>
            <button class="btn" type="button">Default</button>
            <button class="btn btn-soft" type="button">Soft</button>
            <button class="btn btn-ghost" type="button">Ghost</button>
            <button class="btn btn-link" type="button">Link</button>
            <button class="btn btn-danger" type="button">Danger</button>
            <button class="btn btn-primary btn-shine btn-pill" type="button">Shine, pill</button>
          </div>
          <div class="cluster">
            <button class="btn btn-xs" type="button">Extra small</button>
            <button class="btn btn-sm" type="button">Small</button>
            <button class="btn" type="button">Medium</button>
            <button class="btn btn-lg" type="button">Large</button>
            <button class="btn btn-xl" type="button">Extra large</button>
          </div>
          <div class="cluster">
            <button class="btn btn-icon" type="button" aria-label="Edit">
              <Icon name="edit" />
            </button>
            <button class="btn btn-primary btn-icon" type="button" aria-label="Add">
              <Icon name="plus" />
            </button>
            <button class="btn btn-ghost btn-icon" type="button" aria-label="More actions">
              <Icon name="more-horizontal" />
            </button>
          </div>
          <div class="btn-group" role="group" aria-label="Views">
            <button class="btn btn-sm" type="button">Day</button>
            <button class="btn btn-sm" type="button">Week</button>
            <button class="btn btn-sm" type="button">Month</button>
          </div>
          <button class="btn btn-block" type="button">Block button</button>
          <div class="card-inverse p-4 rounded-lg">
            <button class="btn btn-inverse" type="button">Inverse on a dark surface</button>
          </div>
        </div>
      </Panel>

      <Panel id="badges-title" title="Badges and indicators" description="badge.css: the tones, badge-outline, badge-solid, badge-dot, sizes; indicator with a count.">
        <div class="cluster">
          <Badge>Neutral</Badge>
          <Badge tone="brand">Brand</Badge>
          <Badge tone="success" dot>
            Paid
          </Badge>
          <Badge tone="info" dot>
            Open
          </Badge>
          <Badge tone="warning" dot>
            Due today
          </Badge>
          <Badge tone="danger" dot>
            Overdue
          </Badge>
          <span class="badge badge-outline badge-lg">Outline, large</span>
          <span class="badge badge-solid badge-square">Solid, square</span>
          <span class="indicator">
            <Icon name="bell" />
            <span class="indicator-count">4</span>
          </span>
        </div>
      </Panel>

      <Panel id="avatars-title" title="Avatars and people" description="avatar.css: sizes xs to 2xl, tones, square, status dot, avatar-group, person.">
        <div class="stack">
          <div class="cluster">
            <Avatar name="Carla Souza" size="xs" />
            <Avatar name="Rafael Mendes" size="sm" tone="accent" />
            <Avatar name="Júlia Prado" size="lg" tone="neutral" />
            <Avatar name="Marina Alves" size="sm" online />
            <span class="avatar avatar-xs">MA</span>
            <span class="avatar avatar-xl">CS</span>
            <span class="avatar avatar-2xl">RM</span>
          </div>
          <div class="avatar-group" role="group" aria-label="Team">
            <span class="avatar avatar-sm">CS</span>
            <span class="avatar avatar-sm avatar-accent">RM</span>
            <span class="avatar avatar-sm avatar-neutral">JP</span>
            <span class="avatar avatar-sm avatar-square">MA</span>
          </div>
          <div class="person">
            <span class="avatar avatar-sm">CS</span>
            <span class="min-w-0">
              <span class="person-name block">Carla Souza</span>
              <span class="person-meta block">carla@studiolume.com</span>
            </span>
          </div>
        </div>
      </Panel>

      <Panel id="chips-title" title="Chips" description="picks.css: chip and chip-remove, as filters or removable tags.">
        <div class="cluster" style={{ '--gap': '.5rem' }}>
          <span class="chip">Design</span>
          <span class="chip">
            City: Austin <button class="chip-remove" type="button" aria-label="Remove filter City: Austin" />
          </span>
        </div>
      </Panel>
    </div>
  );
}
