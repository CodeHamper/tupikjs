/** The day the board is shown for; a task due before it, and not done, is late. */
export const TODAY = '2026-03-14';

export type TaskColumn = 'todo' | 'doing' | 'review' | 'done';

export interface Task {
  readonly id: string;
  readonly title: string;
  readonly tags: readonly string[];
  readonly due: string;
  readonly column: TaskColumn;
  readonly assignee: string;
  readonly comments: number;
  readonly progress?: number;
}

export const COLUMNS: readonly { readonly id: TaskColumn; readonly label: string; readonly tone: string }[] = [
  { id: 'todo', label: 'To do', tone: 'badge' },
  { id: 'doing', label: 'In progress', tone: 'badge badge-info' },
  { id: 'review', label: 'Review', tone: 'badge badge-warning' },
  { id: 'done', label: 'Done', tone: 'badge badge-success' },
];

export const TASKS: readonly Task[] = [
  { id: 't-1', title: 'Write the March newsletter', tags: ['Content'], due: '2026-03-18', column: 'todo', assignee: 'Carla Souza', comments: 2 },
  { id: 't-2', title: 'Collect photos of the new menu', tags: ['Design'], due: '2026-03-20', column: 'todo', assignee: 'Rafael Mendes', comments: 0 },
  { id: 't-3', title: 'Review supplier contract with Casa Brisa', tags: ['Finance', 'Legal'], due: '2026-03-22', column: 'todo', assignee: 'Júlia Prado', comments: 4 },
  { id: 't-4', title: 'Website refresh: home and pricing pages', tags: ['Design', 'Web'], due: '2026-03-15', column: 'doing', assignee: 'Rafael Mendes', comments: 7, progress: 60 },
  { id: 't-5', title: 'Set up automatic payment reminders', tags: ['Finance'], due: '2026-03-16', column: 'doing', assignee: 'Carla Souza', comments: 1, progress: 30 },
  { id: 't-6', title: 'Price list for the autumn season', tags: ['Sales'], due: '2026-03-14', column: 'review', assignee: 'Marina Alves', comments: 3, progress: 90 },
  { id: 't-7', title: 'Onboarding guide for new staff', tags: ['Team'], due: '2026-03-17', column: 'review', assignee: 'Júlia Prado', comments: 1 },
  { id: 't-8', title: 'Close February books', tags: ['Finance'], due: '2026-03-03', column: 'done', assignee: 'Carla Souza', comments: 0 },
  { id: 't-9', title: 'Fix tax ID on 12 old invoices', tags: ['Finance'], due: '2026-03-05', column: 'done', assignee: 'Marina Alves', comments: 2 },
  { id: 't-10', title: 'Order business cards', tags: ['Admin'], due: '2026-03-06', column: 'done', assignee: 'Rafael Mendes', comments: 0 },
];
