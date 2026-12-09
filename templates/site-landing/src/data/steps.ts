export interface Step {
  readonly title: string;
  readonly description: string;
}

export const STEPS: readonly Step[] = [
  {
    title: 'Bring your data in',
    description: 'Import a spreadsheet or connect the tools you already use. Duplicates are merged as they arrive.',
  },
  {
    title: 'Invite the team',
    description: 'Give each person a role. Everyone starts with the view they need on the first day, nothing more.',
  },
  {
    title: 'Run the work in one place',
    description: 'Track progress, approve changes and share updates without a status meeting for every question.',
  },
];
