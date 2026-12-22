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
  {
    quote: 'New people used to need a week to learn where things were. Now they open the shared view and start on the first day.',
    name: 'Rui Tavares',
    role: 'Studio manager, Northwind Studio',
    initials: 'RT',
  },
  {
    quote: 'We moved 140 open orders in one afternoon, from a spreadsheet. The import told us which five rows had no owner.',
    name: 'Ellen Pine',
    role: 'Partner, Pine and Co',
    initials: 'EP',
  },
];
