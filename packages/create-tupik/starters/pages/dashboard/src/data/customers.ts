export type CustomerStatus = 'active' | 'overdue' | 'new';

export interface Customer {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly phone: string;
  readonly city: string;
  readonly segment: string;
  readonly status: CustomerStatus;
  readonly totalSpent: number;
  readonly openInvoices: number;
  readonly since: string;
  readonly lastOrder: string;
}

export const CUSTOMERS: readonly Customer[] = [
  { id: 'c-01', name: 'Studio Lume', email: 'finance@studiolume.com', phone: '+1 (512) 555-0148', city: 'Austin, TX', segment: 'Design agency', status: 'active', totalSpent: 84200, openInvoices: 1, since: '2023-04-12', lastOrder: '2026-03-02' },
  { id: 'c-02', name: 'Oficina Norte', email: 'contact@oficinanorte.com', phone: '+1 (503) 555-0172', city: 'Portland, OR', segment: 'Auto repair', status: 'overdue', totalSpent: 31155, openInvoices: 2, since: '2024-01-08', lastOrder: '2026-02-27' },
  { id: 'c-03', name: 'Casa Brisa Bakery', email: 'orders@casabrisa.com', phone: '+1 (305) 555-0191', city: 'Miami, FL', segment: 'Food and drink', status: 'overdue', totalSpent: 27600, openInvoices: 1, since: '2022-09-30', lastOrder: '2026-01-29' },
  { id: 'c-04', name: 'Padaria Aurora', email: 'finance@padariaaurora.com', phone: '+1 (206) 555-0129', city: 'Seattle, WA', segment: 'Food and drink', status: 'new', totalSpent: 1190, openInvoices: 0, since: '2026-02-02', lastOrder: '2026-02-26' },
  { id: 'c-05', name: 'Atelier Vento', email: 'billing@atelievento.com', phone: '+1 (415) 555-0136', city: 'San Francisco, CA', segment: 'Fashion', status: 'active', totalSpent: 19840.75, openInvoices: 0, since: '2024-07-19', lastOrder: '2026-02-10' },
  { id: 'c-06', name: 'Rota Certa Logística', email: 'ap@rotacerta.com', phone: '+1 (214) 555-0183', city: 'Dallas, TX', segment: 'Logistics', status: 'active', totalSpent: 152400, openInvoices: 1, since: '2021-11-03', lastOrder: '2026-03-01' },
  { id: 'c-07', name: 'Clínica Vida Plena', email: 'adm@vidaplena.com.br', phone: '+1 (786) 555-0110', city: 'Doral, FL', segment: 'Health', status: 'overdue', totalSpent: 9650, openInvoices: 1, since: '2025-03-14', lastOrder: '2026-02-03' },
  { id: 'c-08', name: 'Horta Viva', email: 'contato@hortaviva.com', phone: '+1 (480) 555-0157', city: 'Phoenix, AZ', segment: 'Retail', status: 'new', totalSpent: 318, openInvoices: 0, since: '2026-02-08', lastOrder: '2026-02-08' },
];
