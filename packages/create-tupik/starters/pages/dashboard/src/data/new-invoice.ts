import * as s from '@tupik/schema/builders';
import { CUSTOMERS } from './customers.js';
import { TODAY } from './tasks.js';

/** 0 is Sunday. Bank transfers settle on weekdays, so an invoice cannot be due on a weekend. */
const isWeekend = (iso: string): boolean => [0, 6].includes(new Date(iso + 'T00:00:00Z').getUTCDay());

/** What the new invoice form may send. The page and the browser hints read the same rules; the action checks them all. */
export const NewInvoice = s.object({
  customer: s.string({ check: (value) => (CUSTOMERS.some((item) => item.name === value) ? undefined : 'Choose a customer from the list') }),
  amount: s.number({ coerce: true, min: 1, max: 1_000_000 }),
  due: s.string({
    format: 'date',
    check: (value) => (value < TODAY ? 'Choose a date from today on' : isWeekend(value) ? 'Choose a weekday' : undefined),
  }),
  note: s.string({ max: 200 }).optional(),
});
