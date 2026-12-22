import * as s from '@tupik/schema/builders';

export const Product = s.object({
  id: s.string(),
  name: s.string(),
  description: s.string(),
  ingredients: s.string(),
  category: s.enum(['paes', 'doces']),
  priceCents: s.number({ int: true }),
  available: s.boolean(),
  /** Units of the batch of the day, and how many are already ordered. */
  batch: s.number({ int: true }),
  ordered: s.number({ int: true }),
});
export type Product = s.Infer<typeof Product>;

export const PERIODS = ['manha', 'tarde', 'noite'] as const;

/**
 * An order, as the form sends it and as the route receives it: one schema on both sides. The messages are written for the
 * person, because the form shows them under each field.
 */
export const NewOrder = s.object({
  productId: s.string({ max: 40 }),
  customer: s.string({
    max: 80,
    check: (value) => (value.trim().length < 3 ? 'Escreva o nome de quem vai receber.' : undefined),
  }),
  email: s.string({
    max: 120,
    check: (value) => (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? undefined : 'Escreva um e-mail completo, como ana@exemplo.com.'),
  }),
  quantity: s.number({
    check: (value) => (Number.isInteger(value) && value >= 1 && value <= 50 ? undefined : 'Peça de 1 a 50 unidades.'),
  }),
  delivery: s.string({
    max: 10,
    check: (value) => (/^\d{4}-\d{2}-\d{2}$/.test(value) ? undefined : 'Escolha o dia da entrega.'),
  }),
  period: s.string({
    max: 10,
    check: (value) => (PERIODS.some((period) => period === value) ? undefined : 'Escolha o horário da entrega.'),
  }),
  gift: s.boolean(),
});
export type NewOrder = s.Infer<typeof NewOrder>;

export const Order = s.object({ number: s.number({ int: true }), delivery: s.string() });
