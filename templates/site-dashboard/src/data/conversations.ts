export interface ChatMessage {
  readonly id: string;
  readonly from: 'them' | 'me';
  readonly text: string;
  readonly time: string;
}

export interface Conversation {
  readonly id: string;
  readonly name: string;
  readonly company: string;
  readonly initials: string;
  readonly online: boolean;
  readonly unread: number;
  readonly preview: string;
  readonly messages: readonly ChatMessage[];
}

export const CONVERSATIONS: readonly Conversation[] = [
  {
    id: 'cv-marina', name: 'Marina Alves', company: 'Studio Lume', initials: 'MA', online: true, unread: 2,
    preview: 'Half now and half on April 10. Is that okay?',
    messages: [
      { id: 'm1', from: 'them', text: 'Hi Carla! The customer on INV-1052 asked if they can pay in two parts.', time: '09:41' },
      { id: 'm2', from: 'them', text: 'Half now and half on April 10. Is that okay with you?', time: '09:41' },
      { id: 'm3', from: 'me', text: 'Sure, that works. Send them the new link and keep the late fee off for this one.', time: '09:44' },
      { id: 'm4', from: 'them', text: 'Done. They already paid the first part.', time: '09:58' },
    ],
  },
  {
    id: 'cv-rafael', name: 'Rafael Mendes', company: 'Oficina Norte', initials: 'RM', online: false, unread: 0,
    preview: 'The new photos are in the shared folder.',
    messages: [
      { id: 'm1', from: 'them', text: 'The new photos are in the shared folder, under Menu 2026.', time: 'Yesterday' },
      { id: 'm2', from: 'me', text: 'Great, I will pick the three for the newsletter tomorrow.', time: 'Yesterday' },
    ],
  },
  {
    id: 'cv-julia', name: 'Júlia Prado', company: 'Casa Brisa Bakery', initials: 'JP', online: true, unread: 0,
    preview: 'Can you send the April payment schedule?',
    messages: [
      { id: 'm1', from: 'them', text: 'Can you send the April payment schedule?', time: '08:12' },
    ],
  },
];
