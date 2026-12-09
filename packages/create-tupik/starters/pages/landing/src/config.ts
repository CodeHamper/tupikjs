import type { FooterGroup } from './components/Footer.js';
import type { NavLink } from './components/Navbar.js';

export const SITE = {
  name: "__TUPIK_BRAND__",
  tagline: 'One calm place for the work that moves your business.',
  /** Public origin of the site (sitemap, canonical links, llms.txt). Replace the placeholder with your domain. */
  origin: 'https://example.com',
  announcement: 'New: shared views for every team, now in preview.',
} as const;

export const NAV_LINKS: readonly NavLink[] = [
  { href: '/#features', label: 'Features' },
  { href: '/#how-it-works', label: 'How it works' },
  { href: '/#pricing', label: 'Pricing' },
  { href: '/#faq', label: 'FAQ' },
];

export const FOOTER_GROUPS: readonly FooterGroup[] = [
  {
    title: 'Product',
    links: [
      { href: '/#features', label: 'Features' },
      { href: '/#how-it-works', label: 'How it works' },
      { href: '/#pricing', label: 'Pricing' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/#faq', label: 'FAQ' },
      { href: '/sign-in', label: 'Sign in' },
      { href: '/account', label: 'My account' },
    ],
  },
];
