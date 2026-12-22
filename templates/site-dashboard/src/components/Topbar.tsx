import ThemeToggle from '../islands/ThemeToggle.js';
import { AccountMenu } from './AccountMenu.js';
import { Icon } from './Icon.js';
import { NotificationsMenu } from './NotificationsMenu.js';

/** Top bar: the mobile menu button (opens the drawer), the search box that opens the command palette, theme, notifications and account. */
export function Topbar() {
  return (
    <header class="topbar">
      <button class="btn btn-ghost btn-icon topbar-mobile-only" type="button" data-open="mobile-nav" aria-label="Open menu" aria-controls="mobile-nav">
        <Icon name="menu" />
      </button>
      {/* A link, so it still leads to the invoice search when the script has not loaded. */}
      <a class="search" href="/invoices" data-open="command-menu" data-hotkey="mod+k" aria-haspopup="dialog" aria-label="Search pages, actions and customers">
        <Icon name="search" />
        <span class="truncate">
          Search<span class="hidden sm:inline"> pages, actions and customers</span>
        </span>
        <kbd class="hidden sm:inline ml-auto">Ctrl K</kbd>
      </a>
      <div class="cluster ml-auto" style={{ '--gap': '.25rem' }}>
        <ThemeToggle />
        <NotificationsMenu />
        <AccountMenu />
      </div>
    </header>
  );
}
