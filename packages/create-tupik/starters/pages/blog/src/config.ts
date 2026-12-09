import type { FooterGroup } from './components/Footer.js';
import type { NavLink } from './components/Navbar.js';

export const SITE = {
  name: "__TUPIK_BRAND__",
  tagline: 'Notes on building for the web, written in the open.',
} as const;

export const NAV_LINKS: readonly NavLink[] = [{ href: '/', label: 'Posts' }];

export const FOOTER_GROUPS: readonly FooterGroup[] = [
  {
    title: 'Read',
    links: [{ href: '/', label: 'All posts' }],
  },
];
