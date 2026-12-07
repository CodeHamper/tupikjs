export interface NavLink {
  readonly href: string;
  readonly label: string;
}

interface SiteHeaderProps {
  readonly brand: string;
  readonly links: readonly NavLink[];
  /** Path of the page being rendered. */
  readonly current: string;
}

/** True when the current path is the link target or lives below it. */
function isCurrent(href: string, current: string): boolean {
  if (href === '/') return current === '/';
  return current === href || current.startsWith(href + '/');
}

function NavItems({ links, current }: { readonly links: readonly NavLink[]; readonly current: string }) {
  return (
    <>
      {links.map((link) => (
        <a
          key={link.href}
          class="nav-link"
          href={link.href}
          aria-current={isCurrent(link.href, current) ? 'page' : undefined}
        >
          {link.label}
        </a>
      ))}
    </>
  );
}

/** Site header with the brand, the desktop navigation and the no-JavaScript mobile menu. */
export function SiteHeader({ brand, links, current }: SiteHeaderProps) {
  return (
    <header class="navbar">
      <div class="container navbar-inner">
        <a class="navbar-brand" href="/">
          {brand}
        </a>
        <nav class="navbar-links" aria-label="Main">
          <NavItems links={links} current={current} />
        </nav>
        <div class="navbar-actions">
          <details class="navbar-mobile">
            <summary class="btn btn-ghost btn-icon" aria-label="Open menu">
              <svg class="icon" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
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
