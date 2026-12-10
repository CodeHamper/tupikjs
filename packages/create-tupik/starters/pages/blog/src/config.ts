import type { FooterGroup } from './components/Footer.js';
import type { NavLink } from './components/Navbar.js';

export const SITE = {
  name: "__TUPIK_BRAND__",
  tagline: 'Notes on building for the web, written in the open.',
  description: 'Essays and field notes on building fast, private websites.',
  /** Public origin for canonical links, sitemap.xml, the RSS feed and llms.txt. Replace it with your domain (https, no path). */
  origin: 'https://example.com',
} as const;

export const NAV_LINKS: readonly NavLink[] = [
  { href: '/', label: 'Posts' },
  { href: '/about', label: 'About' },
];

export const FOOTER_GROUPS: readonly FooterGroup[] = [
  {
    title: 'Read',
    links: [
      { href: '/', label: 'All posts' },
      { href: '/rss.xml', label: 'RSS feed' },
    ],
  },
  {
    title: 'Site',
    links: [{ href: '/about', label: 'About the team' }],
  },
];
