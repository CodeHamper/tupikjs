import type { CustomerStatus } from '../data/customers.js';
import type { InvoiceStatus } from '../data/invoices.js';
import { Badge } from './Badge.js';
import type { BadgeTone } from './Badge.js';

const INVOICE: Record<InvoiceStatus, { readonly label: string; readonly tone: BadgeTone }> = {
  paid: { label: 'Paid', tone: 'success' },
  open: { label: 'Open', tone: 'info' },
  overdue: { label: 'Overdue', tone: 'danger' },
  draft: { label: 'Draft', tone: 'neutral' },
};

const CUSTOMER: Record<CustomerStatus, { readonly label: string; readonly tone: BadgeTone }> = {
  active: { label: 'Active', tone: 'success' },
  overdue: { label: 'Overdue', tone: 'danger' },
  new: { label: 'New', tone: 'info' },
};

export function InvoiceStatusBadge({ status }: { readonly status: InvoiceStatus }) {
  const entry = INVOICE[status];
  return (
    <Badge tone={entry.tone} dot>
      {entry.label}
    </Badge>
  );
}

export function CustomerStatusBadge({ status }: { readonly status: CustomerStatus }) {
  const entry = CUSTOMER[status];
  return (
    <Badge tone={entry.tone} dot>
      {entry.label}
    </Badge>
  );
}
