import { ACCOUNT } from '../data/account.js';
import { initials } from '../format.js';
import { Icon } from './Icon.js';

/** Trial progress and the signed-in person, pinned to the bottom of the sidebar. */
export function SidebarFooter() {
  return (
    <div class="sidebar-footer stack">
      <div class="card card-muted card-compact">
        <div class="card-body stack stack-sm">
          <p class="text-sm font-semibold">Growth plan: 3 of 5 seats used</p>
          <div class="progress" role="progressbar" aria-valuenow={60} aria-valuemin={0} aria-valuemax={100} aria-label="Seats used" style={{ '--value': '60%' }} />
          <a class="btn btn-sm btn-block mt-1" href="/settings">
            <Icon name="users" />
            Invite a teammate
          </a>
        </div>
      </div>
      <div class="person px-2">
        <span class="avatar avatar-sm" role="img" aria-label={ACCOUNT.name}>
          {initials(ACCOUNT.name)}
        </span>
        <span class="min-w-0">
          <span class="person-name block">{ACCOUNT.name}</span>
          <span class="person-meta block">{ACCOUNT.email}</span>
        </span>
      </div>
    </div>
  );
}
