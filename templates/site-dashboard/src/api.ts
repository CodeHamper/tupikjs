import { createModule } from '@tupik/core';
import * as s from '@tupik/schema/builders';
import { inPeriod, readFilters } from './components/invoices/query.js';
import { InvoiceSchema } from './data/invoice-schema.js';
import { INVOICES } from './data/invoices.js';

/** JSON for the islands. Same access rule as the pages, and `response` cuts any field the schema does not list. */
export const api = createModule('/api').get('/invoices', {
  access: 'authenticated',
  schema: { response: { 200: s.array(InvoiceSchema) } },
  // DEMO DATA: replace with your invoice store.
  handler: (ctx) => inPeriod(INVOICES, readFilters(new URL(ctx.req.url).searchParams)),
});
