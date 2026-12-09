import { definePage } from '@tupik/pages';
import { Layout } from '../components/Layout.js';
import { PageHeader } from '../components/PageHeader.js';
import ToastButton from '../islands/ToastButton.js';
import InvoiceTable from '../islands/InvoiceTable.js';
import { INVOICES } from '../data/invoices.js';

export default definePage({
  access: 'authenticated',
  title: 'Invoices',
  head: { description: 'Every invoice of Studio Lume, filterable and sortable, with bulk actions.' },
  component: () => (
    <Layout current="/invoices">
      <PageHeader
        title="Invoices"
        description="Filter by status, select several rows, or delete and undo within eight seconds."
        actions={<ToastButton label="Import spreadsheet" message="Choose a .csv file to import invoices" tone="neutral" />}
      />
      <InvoiceTable rows={INVOICES} />
    </Layout>
  ),
});
