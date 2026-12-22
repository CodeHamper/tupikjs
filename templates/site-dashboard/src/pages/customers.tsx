import { definePage } from '@tupik/pages';
import { CustomerCard } from '../components/customers/CustomerCard.js';
import { CustomerDrawer } from '../components/customers/CustomerDrawer.js';
import { Layout } from '../components/Layout.js';
import { PageHeader } from '../components/PageHeader.js';
import { CUSTOMERS } from '../data/customers.js';
import ToastButton from '../islands/ToastButton.js';

export default definePage({
  access: 'authenticated',
  title: 'Customers',
  head: { description: 'Customers of Studio Lume with their status, spending and open invoices.' },
  component: () => (
    <Layout current="/customers">
      <PageHeader
        title="Customers"
        description={`${CUSTOMERS.length} customers shown · ${CUSTOMERS.filter((customer) => customer.status === 'overdue').length} with overdue invoices`}
        actions={<ToastButton label="Add customer" message="Customer form opens here in the real app" tone="neutral" />}
      />
      <ul class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 list-none p-0" aria-label="Customers">
        {CUSTOMERS.map((customer) => (
          <li key={customer.id}>
            <CustomerCard customer={customer} />
          </li>
        ))}
      </ul>
      {CUSTOMERS.map((customer) => (
        <CustomerDrawer key={customer.id} customer={customer} />
      ))}
    </Layout>
  ),
});
