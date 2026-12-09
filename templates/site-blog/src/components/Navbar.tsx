import { Icon } from './Icon.js';

export interface NavLink {
  readonly href: string;
  readonly label: string;
}

interface NavbarProps {
  readonly brand: string;
  readonly links: readonly NavLink[];
  /** href of the current page. */
  readonly current: string;
}

function NavItems({ links, current }: Pick<NavbarProps, 'links' | 'current'>) {
  return (
    <>
      {links.map((link) => (
        <a key={link.href} class="nav-link" href={link.href} aria-current={link.href === current ? 'page' : undefined}>
          {link.label}
        </a>
      ))}
    </>
  );
}

/** Brand, links, then the actions: RSS, the light/dark switch (driven by the inline head script) and the mobile menu. */
export function Navbar({ brand, links, current }: NavbarProps) {
  return (
    <header class="navbar">
      <div class="container navbar-inner">
        <a class="navbar-brand" href="/">
          <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
            <rect width="32" height="32" rx="9" fill="var(--tk-primary)" />
            <path d="M10 11h12M16 11v11" stroke="var(--tk-on-primary)" stroke-width="3.2" stroke-linecap="round" />
          </svg>
          {brand}
        </a>
        <nav class="navbar-links" aria-label="Main">
          <NavItems links={links} current={current} />
        </nav>
        <div class="navbar-actions">
          <a class="btn btn-ghost btn-icon" href="/rss.xml" aria-label="RSS feed">
            <Icon name="rss" />
          </a>
          <button type="button" class="btn btn-ghost btn-icon" data-theme-toggle aria-label="Dark theme" aria-pressed="false">
            <Icon name="moon" />
          </button>
          <details class="navbar-mobile">
            <summary class="btn btn-ghost btn-icon" aria-label="Open menu">
              <Icon name="menu" />
            </summary>
            <nav class="navbar-mobile-panel" aria-label="Main (mobile)">
              <NavItems links={links} current={current} />
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
