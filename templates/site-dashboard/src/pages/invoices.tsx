import { definePage } from '@tupik/pages';
import * as s from '@tupik/schema/builders';
import { Icon } from '../components/Icon.js';
import { Layout } from '../components/Layout.js';
import { PageHeader } from '../components/PageHeader.js';
import { PeriodFilter } from '../components/invoices/PeriodFilter.js';
import { inPeriod, readFilters } from '../components/invoices/query.js';
import { InvoiceSchema } from '../data/invoice-schema.js';
import { INVOICES } from '../data/invoices.js';
import InvoiceTable from '../islands/InvoiceTable.js';

const InvoicesProps = s.object({
  rows: s.array(InvoiceSchema),
  filters: s.object({ q: s.string(), status: s.enum(['all', 'paid', 'open', 'overdue', 'draft']), from: s.string(), to: s.string() }),
  created: s.boolean(),
});

export default definePage({
  access: 'authenticated',
  props: InvoicesProps,
  // The period is applied here; the text and the status filter the loaded rows in the browser.
  load: (ctx) => {
    const search = new URL(ctx.req.url).searchParams;
    const filters = readFilters(search);
    return { rows: inPeriod(INVOICES, filters), filters, created: search.has('created') };
  },
  title: 'Invoices',
  head: { description: 'Every invoice of Studio Lume, filterable and sortable, with bulk actions.' },
  component: ({ rows, filters, created }) => (
    <Layout current="/invoices">
      <PageHeader
        title="Invoices"
        description="Filter by due date or status, select several rows, or delete and undo within eight seconds."
        actions={
          <a class="btn btn-primary" href="/new-invoice">
            <Icon name="plus" />
            New invoice
          </a>
        }
      />
      {created ? (
        <div class="alert alert-success mb-6" role="status">
          <Icon name="check-circle" />
          <div>
            <p class="alert-title">The invoice passed every check</p>
            <p class="alert-body">This demo has no database, so it is not in the list. Save it in the action of src/pages/new-invoice.tsx.</p>
          </div>
        </div>
      ) : null}
      <PeriodFilter filters={filters} />
      <InvoiceTable rows={rows} filters={filters} />
    </Layout>
  ),
});
