export interface Notification {
  readonly id: string;
  readonly actor: string;
  readonly initials: string;
  readonly text: string;
  readonly when: string;
  readonly topic: string;
  readonly unread: boolean;
}

export const NOTIFICATIONS: readonly Notification[] = [
  { id: 'n-1', actor: 'Marina Alves', initials: 'MA', text: 'mentioned you on INV-1052: "Can you approve the split payment before noon?"', when: '12 min ago', topic: 'Invoices', unread: true },
  { id: 'n-2', actor: 'System', initials: 'SY', text: '3 invoices are due today, totaling $4,410.00', when: '1 hour ago', topic: 'Reminders', unread: true },
  { id: 'n-3', actor: 'Júlia Prado', initials: 'JP', text: 'accepted your invite to Studio Lume', when: '3 hours ago', topic: 'Team', unread: true },
  { id: 'n-4', actor: 'System', initials: 'SY', text: 'Bank statement reconciled: 27 entries matched', when: 'Yesterday', topic: 'Cash', unread: false },
  { id: 'n-5', actor: 'Rafael Mendes', initials: 'RM', text: 'replied to your comment on Q1 budget', when: 'Mar 12', topic: 'Reports', unread: false },
];
