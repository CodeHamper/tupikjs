import ThemeToggle from '../islands/ThemeToggle.js';
import { Icon } from './Icon.js';
import { Logo } from './Logo.js';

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
          <Logo />
          {brand}
        </a>
        <nav class="navbar-links" aria-label="Main">
          <NavItems links={links} current={current} />
        </nav>
        <div class="navbar-actions">
          <ThemeToggle />
          <a class="btn btn-ghost hidden sm:inline-flex" href="/sign-in">
            Sign in
          </a>
          <a class="btn btn-primary hidden sm:inline-flex" href="/#pricing">
            Start free
          </a>
          <details class="navbar-mobile">
            <summary class="btn btn-ghost btn-icon" aria-label="Open menu">
              <Icon name="menu" />
            </summary>
            <nav class="navbar-mobile-panel" aria-label="Main (mobile)">
              <NavItems links={links} current={current} />
              <a class="btn btn-secondary mt-2" href="/sign-in">
                Sign in
              </a>
              <a class="btn btn-primary" href="/#pricing">
                Start free
              </a>
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}
