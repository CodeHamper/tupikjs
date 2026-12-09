import { ACCOUNT } from '../data/account.js';
import { initials } from '../format.js';
import { Icon } from './Icon.js';

/** Account menu: profile links and sign out, which posts to the sign-out page. */
export function AccountMenu() {
  return (
    <details class="dropdown dropdown-end">
      <summary class="btn btn-ghost btn-icon" aria-label={`Account menu for ${ACCOUNT.name}`}>
        <span class="avatar avatar-sm" aria-hidden="true">
          {initials(ACCOUNT.name)}
        </span>
      </summary>
      <div class="dropdown-menu">
        <p class="menu-label">{ACCOUNT.workspace}</p>
        <a class="menu-item" href="/account">
          <Icon name="user" />
          My account
        </a>
        <a class="menu-item" href="/settings">
          <Icon name="settings" />
          Settings
        </a>
        <div class="menu-divider" />
        <form method="post" action="/sign-out">
          <button class="menu-item menu-item-danger" type="submit">
            <Icon name="power" />
            Sign out
          </button>
        </form>
      </div>
    </details>
  );
}
