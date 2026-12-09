import { FOOTER_LINKS, SITE } from '../config.js';

export function Footer() {
  return (
    <footer class="footer">
      <div class="container footer-grid">
        <div class="stack stack-sm">
          <p class="footer-brand">{SITE.name}</p>
          <p class="text-sm text-muted">{SITE.tagline}</p>
        </div>
        <nav class="footer-links" aria-label="Footer">
          {FOOTER_LINKS.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>
      </div>
      <div class="container footer-bottom">
        <p class="text-sm text-muted">Pages rendered on the server, with islands only where a page needs them.</p>
      </div>
    </footer>
  );
}
