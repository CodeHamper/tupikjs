import type { FooterGroup } from './components/Footer.js';
import type { NavLink } from './components/Navbar.js';

export const SITE = {
  name: "__TUPIK_BRAND__",
  tagline: 'One calm place for the work that moves your business.',
} as const;

export const NAV_LINKS: readonly NavLink[] = [
  { href: '/#features', label: 'Features' },
  { href: '/#pricing', label: 'Pricing' },
  { href: '/#faq', label: 'FAQ' },
  { href: '/account', label: 'Account' },
];

export const FOOTER_GROUPS: readonly FooterGroup[] = [
  {
    title: 'Product',
    links: [
      { href: '/#features', label: 'Features' },
      { href: '/#pricing', label: 'Pricing' },
    ],
  },
  {
    title: 'Company',
    links: [
      { href: '/#faq', label: 'FAQ' },
      { href: '/account', label: 'Account' },
    ],
  },
];
