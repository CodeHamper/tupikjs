import type { IconName } from './icons.js';

export interface Feature {
  readonly title: string;
  readonly description: string;
  readonly icon: IconName;
  /** Width in the six-column bento grid: wide spans 4, half spans 3, normal spans 2. Each row must add up to six. */
  readonly size: 'wide' | 'half' | 'normal';
  /** Short list under the text, for the wide card. */
  readonly highlights?: readonly string[];
}

// Rows: wide + normal, half + half, normal + normal + normal. Seven cards fill every row at 48rem and up.
export const FEATURES: readonly Feature[] = [
  {
    title: 'Approvals that move on their own',
    description: 'Send a request once. Reviewers get a reminder where they already work, and the item moves forward when the last person says yes.',
    icon: 'badge-check',
    size: 'wide',
    highlights: ['Request sent to Maya', 'Reminder after 24 hours', 'Approved and filed'],
  },
  { title: 'Set up in minutes', description: 'Import a spreadsheet, invite your team and start the same afternoon.', icon: 'rocket', size: 'normal' },
  { title: 'Numbers you can read', description: 'Targets, progress and trends for every project on one screen, updated as the work changes.', icon: 'chart-bar', size: 'half' },
  { title: 'Permissions per person', description: 'Each member sees what their role needs. Guests get read-only access to the projects they join.', icon: 'lock', size: 'half' },
  { title: 'Works with your tools', description: 'Connect calendars, chat and storage with webhooks and a public API.', icon: 'plug', size: 'normal' },
  { title: 'Private by design', description: 'Your data stays in the region you pick, and every export is recorded in the audit log.', icon: 'shield-check', size: 'normal' },
  { title: 'Made to grow', description: 'Start on one plan and move up when the team does, with no migration.', icon: 'trending-up', size: 'normal' },
];
