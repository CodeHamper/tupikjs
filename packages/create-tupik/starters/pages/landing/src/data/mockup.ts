export interface MockupStat {
  readonly label: string;
  readonly value: string;
  readonly note: string;
  readonly delta?: { readonly value: string; readonly trend: 'up' | 'down' };
}

export interface MockupBar {
  readonly label: string;
  /** Height as a fraction of the chart, from 0 to 1. */
  readonly value: number;
}

export const MOCKUP_STATS: readonly MockupStat[] = [
  { label: 'Open tasks', value: '128', note: '14 due today' },
  { label: 'Done this week', value: '214', note: 'vs 181 last week', delta: { value: '18.2%', trend: 'up' } },
];

export const MOCKUP_BARS: readonly MockupBar[] = [
  { label: 'Oct 13', value: 0.42 },
  { label: 'Oct 20', value: 0.58 },
  { label: 'Oct 27', value: 0.51 },
  { label: 'Nov 3', value: 0.72 },
  { label: 'Nov 10', value: 0.66 },
  { label: 'Nov 17', value: 0.81 },
  { label: 'Nov 24', value: 0.77 },
  { label: 'Dec 1', value: 0.95 },
];
