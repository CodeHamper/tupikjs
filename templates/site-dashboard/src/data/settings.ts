export const NOTIFICATION_CHOICES = [
  { id: 'paid', title: 'Payment received', text: 'When a customer pays an invoice', on: true },
  { id: 'overdue', title: 'Overdue invoices', text: 'Every morning, with a summary', on: true },
  { id: 'mentions', title: 'Mentions', text: 'When someone mentions you in a thread', on: true },
  { id: 'news', title: 'Product news', text: 'Monthly, at most', on: false },
] as const;

export const PLAN_INVOICES = [
  { id: 'mar', month: 'March 2026', amount: 49, status: 'Paid' },
  { id: 'feb', month: 'February 2026', amount: 49, status: 'Paid' },
  { id: 'jan', month: 'January 2026', amount: 49, status: 'Paid' },
] as const;

export const WORKSPACE_DELETE = {
  name: 'Studio Lume',
  customers: '1,284',
  members: 8,
} as const;
