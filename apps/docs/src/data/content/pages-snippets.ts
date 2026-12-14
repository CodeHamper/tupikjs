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

export const headersSnippet = `createPages({
  pages,
  headers: {
    'Content-Security-Policy': "default-src 'self'",
    'X-Content-Type-Options': 'nosniff',
  },
});`;
