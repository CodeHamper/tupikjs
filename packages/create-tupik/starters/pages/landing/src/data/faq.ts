export interface Question {
  readonly question: string;
  readonly answer: string;
}

export const QUESTIONS: readonly Question[] = [
  { question: 'Is there a free trial?', answer: 'Yes. Every plan starts with 14 days free and asks for no card.' },
  { question: 'Can I change plans later?', answer: 'Yes, at any time. Upgrades apply at once and downgrades apply on your next bill.' },
  { question: 'Where does my data live?', answer: 'In the region you pick at sign-up. You can export everything whenever you want.' },
  { question: 'How do I cancel?', answer: 'From the account page, in two clicks. You keep access until the end of the paid period.' },
];
