export interface Plan {
  readonly id: string;
  readonly name: string;
  /** Price per month when billed monthly, in dollars. */
  readonly monthly: number;
  /** Price per month when billed yearly, in dollars. */
  readonly yearly: number;
  readonly blurb: string;
  readonly perks: readonly string[];
  readonly featured: boolean;
}

export const PLANS: readonly Plan[] = [
  {
    id: 'start',
    name: 'Start',
    monthly: 19,
    yearly: 15,
    blurb: 'For freelancers and small projects.',
    perks: ['Up to 50 items a month', 'Two team members', 'Email support'],
    featured: false,
  },
  {
    id: 'growth',
    name: 'Growth',
    monthly: 49,
    yearly: 39,
    blurb: 'For teams that ship every week.',
    perks: ['Unlimited items', 'Ten team members', 'Approvals and reminders', 'Priority support'],
    featured: true,
  },
  {
    id: 'scale',
    name: 'Scale',
    monthly: 129,
    yearly: 103,
    blurb: 'For several units and accounts.',
    perks: ['Everything in Growth', 'Roles per team member', 'Audit log export', 'Dedicated contact'],
    featured: false,
  },
];
