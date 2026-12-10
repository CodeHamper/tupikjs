import type { ComponentChildren } from 'preact';
import { SITE } from '../config.js';
import { Footer } from './Footer.js';
import { Navbar } from './Navbar.js';

/** Top bar, content and footer around every docs page. */
export function Layout({ children }: { readonly children: ComponentChildren }) {
  return (
    <>
      <a class="skip-link" href="#content">
        Skip to content
      </a>
      <Navbar brand={SITE.name} />
      <main id="content">{children}</main>
      <Footer />
    </>
  );
}
