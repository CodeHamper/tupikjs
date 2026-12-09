import type { FooterGroup } from './components/Footer.js';
import type { NavLink } from './components/Navbar.js';

export const SITE = {
  name: "__TUPIK_BRAND__",
  tagline: 'Documentation, rendered on the server.',
} as const;

export const NAV_LINKS: readonly NavLink[] = [{ href: '/docs', label: 'Docs' }];

export const FOOTER_GROUPS: readonly FooterGroup[] = [
  {
    title: 'Docs',
    links: [
      { href: '/docs/introduction', label: 'Introduction' },
      { href: '/docs/installation', label: 'Installation' },
    ],
  },
];
