/** Exemplos de código do guia de migração (Astro e Next.js), com comentários «en|pt». */

export const goldenSnippet = `// scripts/golden-urls.mjs
// «Every URL of the old site must answer 200 in the new build, or be a declared redirect.|Toda URL do site antigo precisa responder 200 no build novo, ou ser um redirect declarado.»
import { readFile } from 'node:fs/promises';

const sitemap = await readFile('golden/sitemap.xml', 'utf8'); // «copied from the old site once|copiado do site antigo uma vez»
const paths = [...sitemap.matchAll(/<loc>https:\\/\\/example\\.com([^<]*)<\\/loc>/g)].map((match) => match[1] || '/');
const { default: server } = await import('../dist/server/server.mjs');

const broken = [];
for (const path of paths) {
  const response = await server.fetch(new Request('http://localhost' + path, { headers: { accept: 'text/html' } }));
  if (response.status !== 200 && response.status !== 308) broken.push(path + ' -> ' + response.status);
}
if (broken.length > 0) throw new Error('URLs that changed:\\n' + broken.join('\\n'));`;

export const collectionSnippet = `// src/content/docs.ts
import { defineCollection, mapText } from '@tupik/pages/content';
import { z } from 'zod';

const glossary = new Map([['router', '/terms/router'], ['island', '/terms/island']]);
const terms = /\\b(router|island)\\b/g;

export const docs = defineCollection({
  schema: z.object({ title: z.string(), date: z.string() }), // «dates stay strings: z.string() or z.coerce.date()|datas continuam strings: z.string() ou z.coerce.date()»
  files: import.meta.glob('./docs/**/*.md', { eager: true, query: '?raw', import: 'default' }), // «no cast needed|sem cast»
  slug: 'path', // «docs/guide/intro.md and docs/api/intro.md no longer collide|docs/guide/intro.md e docs/api/intro.md não colidem mais»
  base: './docs',
  markdown: {
    slugs: 'github', // «the heading ids Astro gives|os ids de título que o Astro gera»
    smartypants: true,
    // «link glossary terms, outside links, code and HTML|liga termos do glossário, fora de links, código e HTML»
    transformInline: (source, { heading }) =>
      heading ? source : mapText(source, (text) => text.replace(terms, (term) => \`[\${term}](\${glossary.get(term)})\`)),
    // «class, target and rel on links: the usual rehype-external-links job|class, target e rel nos links: o trabalho usual do rehype-external-links»
    linkAttributes: ({ external }) => (external ? { target: '_blank', rel: 'noreferrer' } : undefined),
  },
});

docs.get('guide/intro'); // «{ slug, data, body, html, toc }|{ slug, data, body, html, toc }»`;

export const siteSnippet = `// src/app.ts
import { createApp, createModule } from '@tupik/core';
import { createPages } from '@tupik/pages';
import { rssFeed, RSS_CONTENT_TYPE } from '@tupik/pages/feed';
import assets from 'virtual:tupik-pages/assets';
import { posts } from './content/posts';

const ORIGIN = 'https://example.com';

const pages = createPages({
  pages: import.meta.glob('./pages/**/*.tsx', { eager: true }),
  assets,
  head: {
    // «one tag per color scheme: no string replace on the document|uma tag por esquema de cor: sem replace de string no documento»
    meta: [
      { name: 'theme-color', content: '#ffffff', media: '(prefers-color-scheme: light)' },
      { name: 'theme-color', content: '#0a0f1c', media: '(prefers-color-scheme: dark)' },
    ],
    bodyAttrs: { class: 'site' },
    jsonLd: { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Example', url: ORIGIN },
  },
  redirects: { '/old-post': '/posts/new-post' }, // «URLs that changed on purpose|URLs que mudaram de propósito»
  staticPaths: () => ['/rss.xml'],
  sitemap: {
    origin: ORIGIN,
    lastmod: (path) => posts.get(path.replace('/posts/', ''))?.data.date,
    exclude: (path) => path.startsWith('/drafts/'),
  },
});

const feeds = createModule().get('/rss.xml', {
  access: 'public',
  handler: () =>
    new Response(
      rssFeed({
        title: 'Example',
        link: ORIGIN + '/',
        description: 'Posts',
        items: posts.all().map((post) => ({ title: post.data.title, link: \`\${ORIGIN}/posts/\${post.slug}\`, date: post.data.date })),
      }),
      { headers: { 'Content-Type': RSS_CONTENT_TYPE } },
    ),
});

export const app = createApp().register(pages, feeds).notFound(pages.notFound);`;

export const reactCompatSnippet = `// vite.config.ts
import { tupikPages } from '@tupik/pages/vite';

export default {
  // «react, react-dom and react/jsx-runtime resolve to preact/compat|react, react-dom e react/jsx-runtime resolvem para preact/compat»
  plugins: [tupikPages({ reactCompat: true })],
  // «target node: the alias only reaches bundled code, so bundle the React libraries|target node: o alias só alcança código empacotado, então empacote as bibliotecas React»
  ssr: { noExternal: ['some-react-library'] },
};`;

export const proxySnippet = `// «Old app in front, Tupik behind: a route answers from Tupik as soon as it exists there.|App antigo na frente, Tupik atrás: a rota responde pelo Tupik assim que existir lá.»
import { app } from './tupik/app';

export async function middleware(request: Request, next: () => Promise<Response>): Promise<Response> {
  return app.matches(request) ? app.fetch(request) : next();
}`;
