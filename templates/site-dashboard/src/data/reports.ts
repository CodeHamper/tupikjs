export interface Stat {
  readonly id: string;
  readonly label: string;
  readonly value: string;
  readonly delta: string;
  readonly trend: 'up' | 'down';
  /** Good news for a down trend, e.g. overdue going down. */
  readonly goodWhenDown?: boolean;
  readonly spark: readonly number[];
}

export const OVERVIEW_STATS: readonly Stat[] = [
  { id: 'received', label: 'Received', value: '$48,230.00', delta: '12.4%', trend: 'up', spark: [31, 28, 36, 40, 38, 44, 48] },
  { id: 'receivable', label: 'Receivable', value: '$12,910.00', delta: '4.2%', trend: 'down', goodWhenDown: true, spark: [18, 22, 16, 20, 19, 15, 13] },
  { id: 'ticket', label: 'Average ticket', value: '$318.00', delta: '3.1%', trend: 'up', spark: [290, 296, 301, 305, 310, 312, 318] },
  { id: 'overdue', label: 'Overdue rate', value: '2.1%', delta: '0.8 pp', trend: 'down', goodWhenDown: true, spark: [4.1, 3.6, 3.9, 3.2, 2.9, 2.4, 2.1] },
];

export const MONTHS = ['Sep', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar'] as const;

export const CASH_IN_BY_WEEK = {
  labels: ['W1', 'W2', 'W3', 'W4', 'W5'],
  values: [5820, 8140, 4960, 10230, 9180],
} as const;

export const REVENUE_SERIES = {
  labels: MONTHS,
  series: [
    { name: 'Revenue', values: [31200, 33850, 35120, 39400, 37980, 41650, 48230] },
    { name: 'Expenses', values: [21400, 22100, 23950, 24800, 23110, 25640, 27015] },
  ],
} as const;

export const CHANNEL_SERIES = {
  labels: MONTHS,
  series: [
    { name: 'Direct', values: [12, 14, 13, 16, 15, 17, 19] },
    { name: 'Referral', values: [8, 9, 11, 10, 12, 13, 14] },
    { name: 'Partners', values: [4, 5, 4, 6, 7, 6, 8] },
  ],
} as const;

export const TRAFFIC_SOURCES = {
  labels: ['Card payments', 'Bank transfer', 'Pix', 'Cash'],
  values: [48, 27, 18, 7],
} as const;

export const TICKET_SERIES = [290, 296, 301, 305, 310, 312, 318] as const;

export const COLLECTION_GOAL = { label: 'Collected this quarter', value: 72, min: 0, max: 100, target: '$60,000.00' } as const;
