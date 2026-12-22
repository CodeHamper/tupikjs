import type { ComponentChildren } from 'preact';
import { SITE } from '../config.js';
import { APP_NAV } from '../data/app-nav.js';
import ThemeToggle from '../islands/ThemeToggle.js';
import { Icon } from './Icon.js';
import { Logo } from './Logo.js';

interface AppLayoutProps {
  /** href of the current section, highlighted in the sidebar. */
  readonly current: string;
  readonly name: string;
  readonly email: string;
  readonly children: ComponentChildren;
}

/** "Ana Lima" -> "AL". */
function initials(name: string): string {
  return name
    .split(' ')
    .map((part) => part.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

function SidebarContent({ current }: Pick<AppLayoutProps, 'current'>) {
  return (
    <>
      <a class="sidebar-brand" href="/">
        <Logo />
        {SITE.name}
      </a>
      <nav class="sidebar-section" aria-label="Workspace">
        <p class="sidebar-label">Workspace</p>
        {APP_NAV.map((item) => (
          // data-close shuts the phone menu too: two of the links are anchors on the open page.
          <a key={item.href} class="sidebar-link" href={item.href} data-close="" aria-current={item.href === current ? 'page' : undefined}>
            <Icon name={item.icon} />
            {item.label}
          </a>
        ))}
      </nav>
    </>
  );
}

/** Shell of the signed-in area: sidebar (a drawer on phones), top bar with the theme toggle and the account menu, then the content. */
export function AppLayout({ current, name, email, children }: AppLayoutProps) {
  return (
    <>
      <a class="skip-link" href="#content">
        Skip to content
      </a>
      <div class="app-shell lp-app">
        <aside class="sidebar" aria-label="App navigation">
          <SidebarContent current={current} />
        </aside>
        <div class="app-main">
          <header class="topbar">
            <button class="btn btn-ghost btn-icon topbar-mobile-only" type="button" data-open="app-menu" aria-label="Open menu">
              <Icon name="menu" />
            </button>
            <nav class="breadcrumb" aria-label="Breadcrumb">
              <a href="/">Home</a>
              <Icon name="arrow-right" size="sm" />
              <span aria-current="page">Account</span>
            </nav>
            <div class="cluster ml-auto" style={{ '--gap': '.25rem' }}>
              <ThemeToggle />
              <details class="dropdown dropdown-end">
                <summary class="btn btn-ghost btn-icon" aria-label="Account menu">
                  <span class="avatar avatar-sm">{initials(name)}</span>
                </summary>
                <div class="dropdown-menu">
                  <div class="person p-2">
                    <span class="avatar">{initials(name)}</span>
                    <span class="min-w-0">
                      <span class="person-name block">{name}</span>
                      <span class="person-meta block">{email}</span>
                    </span>
                  </div>
                  <div class="menu-divider" />
                  <a class="menu-item" href="/account">
                    <Icon name="user" />
                    My account
                  </a>
                  <a class="menu-item" href="/account#security">
                    <Icon name="shield-check" />
                    Security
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
            </div>
          </header>
          <main class="app-content" id="content">
            {children}
          </main>
        </div>
      </div>
      <dialog id="app-menu" class="modal drawer drawer-start" aria-label="App navigation" style={{ '--modal-w': '20rem' }}>
        <div class="stack p-4">
          <button class="btn btn-ghost btn-icon ml-auto" type="button" data-close="" aria-label="Close menu">
            <Icon name="x" />
          </button>
          <SidebarContent current={current} />
        </div>
      </dialog>
    </>
  );
}
