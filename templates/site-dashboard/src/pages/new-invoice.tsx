import { definePage } from '@tupik/pages';
import { Layout } from '../components/Layout.js';
import { PageHeader } from '../components/PageHeader.js';
import { Panel } from '../components/Panel.js';
import { InvoiceForm } from '../components/invoices/InvoiceForm.js';
import { NewInvoice } from '../data/new-invoice.js';

export default definePage({
  access: 'authenticated',
  title: 'New invoice',
  head: { description: 'Create an invoice: customer, amount and due date.' },
  action: {
    input: NewInvoice,
    // DEMO ONLY: `invoice` is already checked and typed here. Save it, then go to the list.
    handle: (ctx, _invoice) => ctx.redirect('/invoices?created', 303),
  },
  component: ({ form }) => {
    const errors = Object.fromEntries(Object.entries(form?.errors ?? {}).map(([field, messages]) => [field, messages?.[0]]));
    const values = Object.fromEntries(Object.entries(form?.values ?? {}).map(([field, value]) => [field, typeof value === 'string' ? value : '']));
    return (
      <Layout current="/invoices">
        <PageHeader title="New invoice" description="The customer gets a payment link by email as soon as you create it." />
        <div class="max-w-3xl">
          <Panel id="new-invoice-title" title="Invoice details" description="The server checks every field again before it accepts the invoice.">
            <InvoiceForm errors={errors} values={values} />
          </Panel>
        </div>
      </Layout>
    );
  },
});
