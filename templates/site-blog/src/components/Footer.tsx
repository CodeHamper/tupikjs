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

export function Footer({ brand, tagline, groups }: FooterProps) {
  return (
    <footer class="footer">
      <div class="container footer-grid">
        <div class="stack stack-sm">
          <a class="navbar-brand" href="/">
            {brand}
          </a>
          <p class="text-muted text-sm">{tagline}</p>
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
          © {new Date().getFullYear()} {brand}
        </span>
      </div>
    </footer>
  );
}
