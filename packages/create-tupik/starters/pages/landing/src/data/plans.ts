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
  { id: 'start', name: 'Start', monthly: 29, yearly: 24, blurb: 'For freelancers and small projects.', perks: ['Up to 50 items a month', 'Email support'], featured: false },
  {
    id: 'growth',
    name: 'Growth',
    monthly: 79,
    yearly: 66,
    blurb: 'For teams that ship every week.',
    perks: ['Unlimited items', 'Three team members', 'Priority support'],
    featured: true,
  },
  { id: 'scale', name: 'Scale', monthly: 199, yearly: 166, blurb: 'For several units and accounts.', perks: ['Everything in Growth', 'Roles per member', 'Dedicated contact'], featured: false },
];
