/** Trechos de código do guia e da apresentação do @tupik/pages (comentários bilíngues «en|pt»). */

export const app = `import { createApp } from '@tupik/core';
import { createPages } from '@tupik/pages';
import assets from 'virtual:tupik-pages/assets';

const pages = createPages({
  pages: import.meta.glob('./pages/**/*.tsx', { eager: true }),
  assets,
  title: 'My site',
  dev: import.meta.env.DEV, // «access and cut panel on every page|painel de acesso e corte em cada página»
});

// «authenticate turns the request into a principal (or null)|authenticate transforma a requisição num principal (ou null)»
export const app = createApp({ authenticate: (ctx) => findSession(ctx.cookie('session')) })
  .register(pages)
  .notFound(pages.notFound); // «pages/_404.tsx for browsers, JSON for API clients|pages/_404.tsx para navegador, JSON para cliente de API»`;

export const userPage = `import { classify } from '@tupik/core';
import { definePage, notFound } from '@tupik/pages';
import * as s from '@tupik/schema/builders'; // «the builders are the default; any Standard Schema, Zod included, works too|os builders são o padrão; qualquer Standard Schema, incluindo Zod, também funciona»

const Props = classify(
  s.object({ id: s.string(), name: s.string(), email: s.string(), passwordHash: s.string() }),
  { email: 'pii', passwordHash: 'secret' },
);

export default definePage({
  access: 'authenticated',
  props: Props,
  load: async (ctx) => {
    const user = await db.user(ctx.params.id);
    if (!user) return notFound(); // «renders pages/_404.tsx|renderiza pages/_404.tsx»
    return user; // «passwordHash is secret: cut before rendering|passwordHash é secret: sai antes de renderizar»
  },
  component: (user) => <h1>{user.name}</h1>,
});`;

export const islandSnippet = `import { useState } from 'preact/hooks';
import { island } from '@tupik/pages';

export default island('Counter', function Counter() {
  const [n, setN] = useState(0);
  return <button onClick={() => setN(n + 1)}>{n}</button>;
});`;

export const clientSnippet = `import { hydrateIslands } from '@tupik/pages/client';

hydrateIslands(import.meta.glob('./islands/*.tsx'));`;

export const vite = `import { defineConfig } from 'vite';
import { tupikPages } from '@tupik/pages/vite';

export default defineConfig({ plugins: [tupikPages()] });`;

export const server = `import { app } from './app';

export default { fetch: (request: Request) => app.fetch(request) };`;

export const node = `import { serve } from '@tupik/node';
import { withStatic } from '@tupik/pages/node';
import app from './dist/server/server.mjs';

serve(withStatic(app, { dir: 'dist/client' }), { port: 3000 });`;

export const workers = `{
  "main": "dist/server/server.mjs",
  "assets": { "directory": "dist/client", "html_handling": "drop-trailing-slash" }
}`;

export const actionSnippet = `import { classify } from '@tupik/core';
import { actionError, definePage } from '@tupik/pages';
import * as s from '@tupik/schema/builders';

const SignIn = classify(s.object({ email: s.string({ format: 'email' }), password: s.string({ min: 8 }) }), { password: 'secret' });

export default definePage({
  access: 'public',
  action: {
    input: SignIn,
    handle: async (ctx, { email, password }) => {
      const session = await auth.signIn(email, password);
      if (!session) return actionError({ _form: 'Wrong email or password' });
      return ctx.redirect('/account', 303);
    },
  },
  // «form: errors and the values typed, never the password|form: erros e os valores digitados, nunca a senha»
  component: ({ form }) => (
    <form method="post">
      <input name="email" type="email" value={form?.values.email ?? ''} />
      <input name="password" type="password" />
      {form?.errors._form && <p role="alert">{form.errors._form[0]}</p>}
      <button>Sign in</button>
    </form>
  ),
});`;

export const layoutSnippet = `import { defineLayout } from '@tupik/pages';

// «wraps every page in pages/ and below|envolve toda página em pages/ e abaixo»
export default defineLayout(({ children }) => (
  <>
    <header>My site</header>
    <main>{children}</main>
  </>
));`;

export const hydrateSnippet = `export default island('Comments', Comments, { hydrate: 'visible' });
export const Menu = island('Menu', MobileMenu, { hydrate: 'media', media: '(max-width: 40rem)' });`;

export const navigationSnippet = `createPages({
  pages,
  assets,
  viewTransitions: true, // «@view-transition between pages|@view-transition entre páginas»
  prefetch: 'hover', // «speculation rules, no JavaScript|speculation rules, sem JavaScript»
});`;

export const prerenderSnippet = `export default definePage({
  access: 'public',
  props: PostProps,
  // «one static file per post: dist/client/blog/<slug>/index.html|um arquivo estático por post: dist/client/blog/<slug>/index.html»
  prerender: () => posts.all().map((post) => ({ slug: post.slug })),
  load: (ctx) => posts.get(ctx.params.slug) ?? notFound(),
  component: (post) => <article dangerouslySetInnerHTML={{ __html: post.html }} />,
});`;

export const contentSnippet = `import { classify } from '@tupik/core';
import { defineCollection } from '@tupik/pages/content';
import * as s from '@tupik/schema/builders';

export const posts = defineCollection({
  schema: classify(s.object({ title: s.string(), date: s.string(), reviewer: s.string() }), { reviewer: 'secret' }),
  files: import.meta.glob('./posts/*.md', { eager: true, query: '?raw', import: 'default' }),
});

posts.all(); // «[{ slug, data, body, html, toc }], drafts left out|[{ slug, data, body, html, toc }], rascunhos de fora»`;

export const imageSnippet = `import { cloudflareImages, Image } from '@tupik/pages/image';

<Image src="/hero.jpg" alt="Team at work" width={1200} height={600} widths={[480, 800, 1200]} loader={cloudflareImages()} priority />;`;

export const renderSnippet = `import { defineCollection } from '@tupik/pages/content';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import rehypeSanitize from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import { remarkPronunciation } from './remark-pronunciation'; // «your plugin|seu plugin»

export const lessons = defineCollection({
  schema, // «declares pronunciation: s.record(s.string())|declara pronunciation: s.record(s.string())»
  files,
  unknownFields: 'error',
  render: (body, { data }) =>
    String(
      unified()
        .use(remarkParse)
        .use(remarkPronunciation, { words: data.pronunciation })
        .use(remarkRehype)
        .use(rehypeSanitize)
        .use(rehypeStringify)
        .processSync(body),
    ),
});`;

export const headersSnippet = `import { createPages, INLINE_STYLE_HASHES } from '@tupik/pages';

createPages({
  pages,
  headers: {
    'Content-Security-Policy': \`default-src 'self'; style-src 'self' \${INLINE_STYLE_HASHES.island}\`,
    'X-Content-Type-Options': 'nosniff',
  },
});`;

export const islandStoreSnippet = `import { useEffect, useState } from 'preact/hooks';

type Listener<T> = (value: T) => void;

export function createStore<T>(initial: T) {
  let value = initial;
  const listeners = new Set<Listener<T>>();
  return {
    get: (): T => value,
    set(next: T): void {
      value = next;
      for (const listener of listeners) listener(value);
    },
    subscribe(listener: Listener<T>): () => void {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

// «initial is what the server rendered: the first client render must give the same HTML|initial é o que o servidor renderizou: a primeira renderização no cliente precisa dar o mesmo HTML»
export function useStore<T>(store: ReturnType<typeof createStore<T>>, initial: T): T {
  const [value, setValue] = useState(initial);
  useEffect(() => {
    setValue(store.get()); // «what changed before this island hydrated|o que mudou antes de esta ilha hidratar»
    return store.subscribe(setValue);
  }, [store]);
  return value;
}

export const cartCount = createStore(0);

// «src/islands/AddToCart.tsx|src/islands/AddToCart.tsx»
export default island('AddToCart', function AddToCart() {
  return <button onClick={() => cartCount.set(cartCount.get() + 1)}>Add</button>;
});

// «src/islands/CartBadge.tsx: the count of the server comes as a prop|src/islands/CartBadge.tsx: a contagem do servidor vem como prop»
export default island('CartBadge', function CartBadge({ count }: { count: number }) {
  return <span>{useStore(cartCount, count)}</span>;
});`;

export const islandEventsSnippet = `const CART_CHANGED = 'shop:cart-changed'; // «prefixed: event names are global to the page|com prefixo: nomes de evento são globais na página»

export interface CartChanged {
  readonly count: number;
}

export function emitCartChanged(detail: CartChanged): void {
  document.dispatchEvent(new CustomEvent<CartChanged>(CART_CHANGED, { detail }));
}

// «Returns the function that unsubscribes: call it from the cleanup of useEffect.|Devolve a função que cancela a inscrição: chame-a na limpeza do useEffect.»
export function onCartChanged(listener: (detail: CartChanged) => void): () => void {
  const handle = (event: Event): void => {
    const detail: unknown = (event as CustomEvent<unknown>).detail;
    // «Any script of the page can dispatch this name: check the shape first.|Qualquer script da página pode disparar esse nome: confira o formato antes.»
    if (typeof detail === 'object' && detail !== null && typeof (detail as CartChanged).count === 'number') listener(detail as CartChanged);
  };
  document.addEventListener(CART_CHANGED, handle);
  return () => document.removeEventListener(CART_CHANGED, handle);
}`;
