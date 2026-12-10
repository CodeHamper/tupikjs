import { INVOICES } from './data/invoices.js';
import type { IconName } from './data/icons.js';

export const SITE = {
  name: "__TUPIK_BRAND__",
  /** Origin used by the sitemap; the public pages are the only ones it lists. */
  origin: 'https://app.example.com',
} as const;

export interface NavItem {
  readonly href: string;
  readonly label: string;
  readonly icon: IconName;
  readonly count?: number;
}

interface NavSection {
  readonly title?: string;
  readonly items: readonly NavItem[];
}

const OPEN_INVOICES = INVOICES.filter((invoice) => invoice.status === 'open' || invoice.status === 'overdue').length;

export const NAV_SECTIONS: readonly NavSection[] = [
  {
    items: [
      { href: '/', label: 'Overview', icon: 'home' },
      { href: '/invoices', label: 'Invoices', icon: 'receipt', count: OPEN_INVOICES },
      { href: '/customers', label: 'Customers', icon: 'users' },
      { href: '/board', label: 'Board', icon: 'kanban' },
      { href: '/inbox', label: 'Inbox', icon: 'inbox', count: 2 },
      { href: '/reports', label: 'Reports', icon: 'chart-bar' },
    ],
  },
  {
    title: 'Workspace',
    items: [
      { href: '/settings', label: 'Settings', icon: 'settings' },
      { href: '/account', label: 'Account', icon: 'user' },
      { href: '/components', label: 'Components', icon: 'layout' },
    ],
  },
];

export const WORKSPACES = [
  { id: 'studio-lume', name: 'Studio Lume', role: 'Owner' },
  { id: 'oficina-norte', name: 'Oficina Norte', role: 'Accountant' },
] as const;
