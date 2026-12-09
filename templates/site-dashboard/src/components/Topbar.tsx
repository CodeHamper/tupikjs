import ThemeToggle from '../islands/ThemeToggle.js';
import { AccountMenu } from './AccountMenu.js';
import { Icon } from './Icon.js';
import { NotificationsMenu } from './NotificationsMenu.js';

/** Top bar: the mobile menu button (opens the drawer), search, theme, notifications and account. */
export function Topbar() {
  return (
    <header class="topbar">
      <button class="btn btn-ghost btn-icon topbar-mobile-only" type="button" data-open="mobile-nav" aria-label="Open menu" aria-controls="mobile-nav">
        <Icon name="menu" />
      </button>
      <form class="search" role="search" action="/invoices" method="get">
        <Icon name="search" />
        <label class="sr-only" for="site-search">
          Search customers or invoices
        </label>
        <input id="site-search" type="search" name="q" placeholder="Search customer or invoice" />
        <kbd>/</kbd>
      </form>
      <div class="cluster ml-auto" style={{ '--gap': '.25rem' }}>
        <ThemeToggle />
        <NotificationsMenu />
        <AccountMenu />
      </div>
    </header>
  );
}
