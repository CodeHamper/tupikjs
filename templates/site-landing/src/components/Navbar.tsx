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

export function Navbar({ brand, links, current }: NavbarProps) {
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
