import type { LayoutProps } from '@tupik/pages';
import { defineLayout } from '@tupik/pages';
import { SiteFooter } from '../components/SiteFooter.js';
import { SiteHeader } from '../components/SiteHeader.js';
import type { NavLink } from '../components/SiteHeader.js';

/** Links of the shared navigation, rendered with `.map` by the header. */
const NAV_LINKS: readonly NavLink[] = [
  { href: '/', label: 'Home' },
  { href: '/docs', label: 'Docs' },
  { href: '/users/1', label: 'Profile' },
  { href: '/contact', label: 'Contact' },
];

/** Root layout: `_layout.tsx` default-exports `defineLayout(...)`, so it wraps every page below `pages/`. */
export function Layout({ page, children }: LayoutProps) {
  return (
    <>
      <a class="skip-link" href="#content">
        Skip to content
      </a>
      <SiteHeader brand="Tupik Pages" links={NAV_LINKS} current={page.path} />
      <main id="content" class="ex-main">{children}</main>
      <SiteFooter />
    </>
  );
}

export default defineLayout(Layout, { head: { htmlAttrs: { 'data-theme': 'light' } } });
