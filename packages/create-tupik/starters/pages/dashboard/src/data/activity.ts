export interface ActivityEntry {
  readonly id: string;
  readonly actor: string;
  readonly initials: string;
  readonly text: string;
  readonly when: string;
  readonly kind: 'comment' | 'payment' | 'move' | 'member' | 'file';
}

export const ACTIVITY: readonly ActivityEntry[] = [
  { id: 'a-1', actor: 'Marina Alves', initials: 'MA', text: 'commented on INV-1052: approved the split into two payments.', when: '12 min ago', kind: 'comment' },
  { id: 'a-2', actor: 'Padaria Aurora', initials: 'PA', text: 'paid $415.00 for INV-1049.', when: '1 hour ago', kind: 'payment' },
  { id: 'a-3', actor: 'Rafael Mendes', initials: 'RM', text: 'moved "Website refresh" from In progress to Review.', when: '2 hours ago', kind: 'move' },
  { id: 'a-4', actor: 'Júlia Prado', initials: 'JP', text: 'joined the team as Accountant.', when: 'Yesterday', kind: 'member' },
  { id: 'a-5', actor: 'Carla Souza', initials: 'CS', text: 'attached 2 files to "March close".', when: 'Yesterday', kind: 'file' },
];
