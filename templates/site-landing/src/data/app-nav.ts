import type { IconName } from './icons.js';

export interface AppNavItem {
  readonly label: string;
  readonly href: string;
  readonly icon: IconName;
}

/** Sidebar of the signed-in area. The sections are anchors on the account page. */
export const APP_NAV: readonly AppNavItem[] = [
  { label: 'Overview', href: '/account', icon: 'home' },
  { label: 'Plan and billing', href: '/account#billing', icon: 'credit-card' },
  { label: 'Security', href: '/account#security', icon: 'shield-check' },
];
