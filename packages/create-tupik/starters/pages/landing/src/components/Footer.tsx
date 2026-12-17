import { Logo } from './Logo.js';
import type { NavLink } from './Navbar.js';

export interface FooterGroup {
  readonly title: string;
  readonly links: readonly NavLink[];
}

interface FooterProps {
  readonly brand: string;
  readonly tagline: string;
  readonly groups: readonly FooterGroup[];
}

/** Brand block, one column per group, and the copyright line. The grid widens to fit the groups. */
export function Footer({ brand, tagline, groups }: FooterProps) {
  return (
    <footer class="footer lp-footer">
      <div class="container footer-grid" style={{ '--cols': String(groups.length) }}>
        <div class="footer-brand">
          <a class="navbar-brand" href="/">
            <Logo size={24} />
            {brand}
          </a>
          <p class="text-sm">{tagline}</p>
          <span class="badge badge-success self-start">All systems operational</span>
        </div>
        {groups.map((group) => (
          <nav key={group.title} class="footer-links" aria-label={group.title}>
            <p class="footer-title">{group.title}</p>
            {group.links.map((link) => (
              <a key={link.href} href={link.href}>
                {link.label}
              </a>
            ))}
          </nav>
        ))}
      </div>
      <div class="container footer-bottom">
        <span>
          © {new Date().getFullYear()} {brand}. All rights reserved.
        </span>
        <a href="/#pricing">Start free</a>
      </div>
    </footer>
  );
}
