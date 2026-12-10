export type InvoiceStatus = 'paid' | 'open' | 'overdue' | 'draft';

export interface Invoice {
  readonly id: string;
  readonly number: string;
  readonly customer: string;
  readonly email: string;
  readonly amount: number;
  readonly issued: string;
  readonly due: string;
  readonly status: InvoiceStatus;
}

export const INVOICES: readonly Invoice[] = [
  { id: 'inv-1052', number: 'INV-1052', customer: 'Studio Lume', email: 'finance@studiolume.com', amount: 12480, issued: '2026-02-20', due: '2026-03-05', status: 'open' },
  { id: 'inv-1051', number: 'INV-1051', customer: 'Oficina Norte', email: 'contact@oficinanorte.com', amount: 860.5, issued: '2026-02-18', due: '2026-03-07', status: 'open' },
  { id: 'inv-1050', number: 'INV-1050', customer: 'Casa Brisa Bakery', email: 'orders@casabrisa.com', amount: 2310, issued: '2026-01-29', due: '2026-02-12', status: 'overdue' },
  { id: 'inv-1049', number: 'INV-1049', customer: 'Padaria Aurora', email: 'finance@padariaaurora.com', amount: 415, issued: '2026-02-26', due: '2026-03-12', status: 'paid' },
  { id: 'inv-1048', number: 'INV-1048', customer: 'Atelier Vento', email: 'billing@atelievento.com', amount: 3920.75, issued: '2026-02-10', due: '2026-02-24', status: 'paid' },
  { id: 'inv-1047', number: 'INV-1047', customer: 'Clínica Vida Plena', email: 'adm@vidaplena.com.br', amount: 1875, issued: '2026-02-03', due: '2026-02-17', status: 'overdue' },
  { id: 'inv-1046', number: 'INV-1046', customer: 'Rota Certa Logística', email: 'ap@rotacerta.com', amount: 7340, issued: '2026-03-01', due: '2026-03-15', status: 'draft' },
  { id: 'inv-1045', number: 'INV-1045', customer: 'Mercado Ponte', email: 'pagamentos@mercadoponte.com', amount: 528.4, issued: '2026-02-14', due: '2026-03-01', status: 'paid' },
  { id: 'inv-1044', number: 'INV-1044', customer: 'Estúdio Fio Dourado', email: 'hello@fiodourado.com', amount: 1190, issued: '2026-02-21', due: '2026-03-09', status: 'open' },
  { id: 'inv-1043', number: 'INV-1043', customer: 'Garagem Motor Sul', email: 'financeiro@motorsul.com', amount: 4625.2, issued: '2026-01-15', due: '2026-01-30', status: 'overdue' },
  { id: 'inv-1042', number: 'INV-1042', customer: 'Horta Viva', email: 'contato@hortaviva.com', amount: 318, issued: '2026-02-08', due: '2026-02-22', status: 'paid' },
  { id: 'inv-1041', number: 'INV-1041', customer: 'Lar Pequeno Berçário', email: 'secretaria@larpequeno.org', amount: 2760, issued: '2026-02-25', due: '2026-03-11', status: 'open' },
];
