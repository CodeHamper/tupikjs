import { createApp, createModule, defineErrors } from '@tupik/core';
import * as s from '@tupik/schema/builders';
import { NewOrder, Order, Product } from './schema';
import type { Product as ProductType } from './schema';

const PRODUCTS: readonly ProductType[] = [
  {
    id: 'fermentacao-natural',
    name: 'Pão de fermentação natural',
    description: 'Casca grossa e miolo úmido, assado às cinco da manhã. Pesa 700 g e dura três dias fora da geladeira.',
    ingredients: 'Farinha de trigo, água, sal e fermento natural. Contém glúten.',
    category: 'paes',
    priceCents: 2800,
    available: true,
    batch: 24,
    ordered: 18,
  },
  {
    id: 'pao-de-queijo',
    name: 'Pão de queijo',
    description: 'Queijo meia cura da Serra da Canastra. Dez unidades de 40 g, prontas para comer.',
    ingredients: 'Polvilho azedo, queijo, ovos, leite e sal. Contém leite e ovos.',
    category: 'paes',
    priceCents: 2450,
    available: true,
    batch: 40,
    ordered: 12,
  },
  {
    id: 'bolo-de-fuba',
    name: 'Bolo de fubá com goiabada',
    description: 'Serve oito pessoas. A goiabada vai em pedaços, no meio da massa.',
    ingredients: 'Fubá, ovos, leite, goiabada cascão e manteiga. Contém leite, ovos e glúten.',
    category: 'doces',
    priceCents: 4600,
    available: true,
    batch: 10,
    ordered: 9,
  },
  {
    id: 'sonho',
    name: 'Sonho de creme',
    description: 'Frito no dia e recheado na hora. Sai só aos sábados.',
    ingredients: 'Farinha de trigo, leite, ovos, açúcar e baunilha. Contém glúten, leite e ovos.',
    category: 'doces',
    priceCents: 1150,
    available: false,
    batch: 30,
    ordered: 30,
  },
];

const errors = defineErrors({
  PRODUCT_NOT_FOUND: { status: 404, title: 'Produto não encontrado' },
  PRODUCT_UNAVAILABLE: { status: 409, title: 'Este produto está em falta' },
});

let lastOrder = 1041;

const products = createModule('/products', { access: 'public' }).get('/', {
  schema: { response: { 200: s.array(Product) } },
  handler: () => [...PRODUCTS],
});

const orders = createModule('/orders', { access: 'public' }).post('/', {
  schema: { body: NewOrder, response: { 200: Order } },
  errors: [errors.PRODUCT_NOT_FOUND, errors.PRODUCT_UNAVAILABLE],
  handler: (ctx) => {
    const product = PRODUCTS.find((entry) => entry.id === ctx.body.productId) ?? ctx.fail('PRODUCT_NOT_FOUND');
    if (!product.available) return ctx.fail('PRODUCT_UNAVAILABLE');
    lastOrder += 1;
    return { number: lastOrder, delivery: ctx.body.delivery };
  },
});

export const app = createApp().register(products, orders);
export type Api = typeof app;
