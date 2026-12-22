import * as s from '@tupik/schema/builders';

/** One invoice as pages and the API return it. A field the schema does not list is cut from both answers. */
export const InvoiceSchema = s.object({
  id: s.string(),
  number: s.string(),
  customer: s.string(),
  email: s.string(),
  amount: s.number(),
  issued: s.string(),
  due: s.string(),
  status: s.enum(['paid', 'open', 'overdue', 'draft']),
});
