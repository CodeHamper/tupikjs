export interface Testimonial {
  readonly quote: string;
  readonly name: string;
  readonly role: string;
  readonly initials: string;
}

export const TESTIMONIALS: readonly Testimonial[] = [
  {
    quote: 'We cut the Monday status meeting to ten minutes. Everyone already knows what is blocked before we sit down.',
    name: 'Maya Ortiz',
    role: 'Operations lead, Harbor Coffee',
    initials: 'MO',
  },
  {
    quote: 'The approval flow replaced three chat threads and a shared spreadsheet. Nothing gets lost between the designer and the client.',
    name: 'Daniel Park',
    role: 'Founder, Lumen Labs',
    initials: 'DP',
  },
  {
    quote: 'Permissions decided it for us. The auditor gets read-only access and the front desk never sees payroll.',
    name: 'Priya Shah',
    role: 'Finance manager, Atlas Clinic',
    initials: 'PS',
  },
];
