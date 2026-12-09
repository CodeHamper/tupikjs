export interface Feature {
  readonly title: string;
  readonly description: string;
}

export const FEATURES: readonly Feature[] = [
  { title: 'Set up in minutes', description: 'Import your data from a spreadsheet and start the same afternoon.' },
  { title: 'Permissions per person', description: 'Everyone sees what their role needs and nothing more.' },
  { title: 'Numbers you can read', description: 'What came in, what is due and what is left, in one glance.' },
  { title: 'Fast by default', description: 'Pages are rendered on the server and ship JavaScript only where they need it.' },
  { title: 'Private by design', description: 'Every page declares who may open it, and secret fields never reach the HTML.' },
  { title: 'Made to grow', description: 'Start on one plan and move up when the team does, with no migration.' },
];
