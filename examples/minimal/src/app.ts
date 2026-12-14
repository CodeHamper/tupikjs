import { createApp, createModule, defineErrors } from '@tupik/core';
import * as s from '@tupik/schema/builders';

export interface User {
  id: string;
  name: string;
}

declare module '@tupik/core' {
  interface TupikRegister {
    principal: User;
  }
}

const Book = s.object({ id: s.string(), title: s.string(), author: s.string() });
type Book = s.Infer<typeof Book>;

const BOOKS: readonly Book[] = [
  { id: 'b1', title: 'Dom Casmurro', author: 'Machado de Assis' },
  { id: 'b2', title: 'Grande Sertão: Veredas', author: 'Guimarães Rosa' },
  { id: 'b3', title: 'Memórias Póstumas de Brás Cubas', author: 'Machado de Assis' },
];

/** Demo sign-in: a fixed bearer token per user. Use `session()` or `jwt()` from @tupik/middleware in a real app. */
const USERS_BY_BEARER: Readonly<Record<string, User>> = {
  'demo-ana': { id: 'ana', name: 'Ana' },
  'demo-bia': { id: 'bia', name: 'Bia' },
};

const errors = defineErrors({
  BOOK_NOT_FOUND: { status: 404, title: 'Book not found' },
});

const catalog = createModule('/books', { access: 'public' })
  .get('/', {
    schema: { query: s.object({ author: s.string({ max: 100 }).optional() }), response: { 200: s.array(Book) } },
    handler: (ctx) => BOOKS.filter((book) => ctx.query.author === undefined || book.author === ctx.query.author),
  })
  .get('/:id', {
    schema: { params: s.object({ id: s.string({ max: 20 }) }), response: { 200: Book } },
    errors: [errors.BOOK_NOT_FOUND],
    handler: (ctx) => BOOKS.find((book) => book.id === ctx.params.id) ?? ctx.fail('BOOK_NOT_FOUND'),
  });

const account = createModule('/me', { access: 'authenticated' }).get('/', {
  handler: (ctx) => ({ id: ctx.principal.id, name: ctx.principal.name }),
});

const health = createModule().get('/health', { access: 'public', handler: () => ({ ok: true }) });

export const app = createApp({
  authenticate: (ctx) => {
    const token = ctx.req.headers.get('authorization')?.replace(/^Bearer /, '');
    return token === undefined ? null : (USERS_BY_BEARER[token] ?? null);
  },
}).register(health, catalog, account);

export default app;
