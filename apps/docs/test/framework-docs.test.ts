import { describe, expect, it } from 'vitest';
import type { PageAssets } from '@tupik/pages';
import { createSite } from '../src/site.js';
import layout from '../src/pages/_layout.js';
import docsLayout from '../src/pages/docs/_layout.js';
import notFoundPage from '../src/pages/_404.js';
import quickstartPage from '../src/pages/docs/quickstart.js';
import routerPage from '../src/pages/docs/router.js';
import schemaPage from '../src/pages/docs/schema.js';
import clientPage from '../src/pages/docs/client.js';
import openapiPage from '../src/pages/docs/openapi.js';
import nodePage from '../src/pages/docs/node.js';
import edgeBunPage from '../src/pages/docs/edge-bun.js';
import infraPage from '../src/pages/docs/infra.js';
import apiPage from '../src/pages/docs/api.js';
import { COURSE_URL } from '../src/data/site.js';

const PAGES = {
  '/pages/docs/quickstart.tsx': quickstartPage,
  '/pages/docs/router.tsx': routerPage,
  '/pages/docs/schema.tsx': schemaPage,
  '/pages/docs/client.tsx': clientPage,
  '/pages/docs/openapi.tsx': openapiPage,
  '/pages/docs/node.tsx': nodePage,
  '/pages/docs/edge-bun.tsx': edgeBunPage,
  '/pages/docs/infra.tsx': infraPage,
  '/pages/docs/api.tsx': apiPage,
  '/pages/docs/_layout.tsx': docsLayout,
  '/pages/_layout.tsx': layout,
  '/pages/_404.tsx': notFoundPage,
} as const;

type RouteCase = {
  readonly path: string;
  readonly title: string;
  readonly en: string;
  readonly pt: string;
};

const CASES: readonly RouteCase[] = [
  {
    path: '/docs/quickstart/',
    title: 'Quickstart · Tupik docs',
    en: 'A module declares routes, the app registers them and the driver delivers the response.',
    pt: 'Um módulo declara rotas, o app as registra e o driver entrega a resposta.',
  },
  {
    path: '/docs/router/',
    title: 'Radix router · Tupik docs',
    en: 'The Radix Tree router keeps one tree per method and matches paths without allocating on the hot path.',
    pt: 'O roteador Radix Tree guarda uma árvore por método e casa caminhos sem alocar no hot path.',
  },
  {
    path: '/docs/schema/',
    title: 'Schema &#38; validation · Tupik docs',
    en: 'One contract: any Standard Schema v1 schema validates body, query, params and headers',
    pt: 'Um contrato só: qualquer schema Standard Schema v1 valida body, query, params e headers',
  },
  {
    path: '/docs/client/',
    title: 'RPC client · Tupik docs',
    en: 'The client turns HTTP calls into discriminated results, without generating a separate client codebase.',
    pt: 'O cliente transforma chamadas HTTP em resultados discriminados, sem gerar código de cliente separado.',
  },
  {
    path: '/docs/openapi/',
    title: 'OpenAPI 3.1 · Tupik docs',
    en: 'The generator turns the routes registered in the app into an OpenAPI 3.1 or 3.2 document.',
    pt: 'O gerador converte as rotas registradas no app em um documento OpenAPI 3.1 ou 3.2.',
  },
  {
    path: '/docs/node/',
    title: 'Node.js · Tupik docs',
    en: 'The Node.js driver serves any object with fetch(request) over node:http, on Node.js 22 and 24 (22.12 or newer).',
    pt: 'O driver Node.js serve qualquer objeto com fetch(request) sobre node:http, em Node.js 22 e 24 (22.12 ou mais novo).',
  },
  {
    path: '/docs/edge-bun/',
    title: 'Edge &#38; Bun · Tupik docs',
    en: 'The same app runs on Cloudflare Workers, Deno, Fastly Compute and Bun, all verified',
    pt: 'O mesmo app roda em Cloudflare Workers, Deno, Fastly Compute e Bun, todos verificados',
  },
  {
    path: '/docs/infra/',
    title: 'Infra · Tupik docs',
    en: 'Production building blocks with zero dependencies and no node:* imports',
    pt: 'Blocos de produção sem dependências e sem imports node:*',
  },
  {
    path: '/docs/api/',
    title: 'API reference · Tupik docs',
    en: 'in-process, no socket',
    pt: 'in-process, sem socket',
  },
];

const NO_ASSETS: PageAssets = {};

function makeApp() {
  return createSite(PAGES, NO_ASSETS);
}

async function get(path: string) {
  return makeApp().fetch(new Request(`http://localhost${path}`, { headers: { accept: 'text/html' } }));
}

describe('framework docs', () => {
  for (const route of CASES) {
    it(`renders ${route.path} with the right title and both languages`, async () => {
      const res = await get(route.path);
      expect(res.status).toBe(200);
      const html = await res.text();
      expect(html).toContain(`<title>${route.title}</title>`);
      expect(html).toContain(`<link rel="canonical" href="https://tupik.org${route.path}">`);
      expect(html).toContain(route.en);
      expect(html).toContain(route.pt);
    });
  }
});

describe('quickstart next steps', () => {
  it('points to the free intro course in both languages, after the last step', async () => {
    const html = await (await get('/docs/quickstart/')).text();
    const start = html.indexOf('Next steps');
    expect(start).toBeGreaterThan(html.indexOf('5. Test without a server'));
    const section = html.slice(start, html.indexOf('</article>', start) === -1 ? undefined : html.indexOf('</article>', start));
    expect(section).toContain('Próximos passos');
    // Exact text, no pattern: the URL has dots that a regular expression would read as any character.
    expect(section.split(`<a href="${COURSE_URL}" rel="noopener">`)).toHaveLength(3);
    expect(section).toMatch(/<p lang="en">[^]*?<a href="[^"]+" rel="noopener">Course: Intro to Tupik<\/a>[^]*?<\/p>/);
    expect(section).toMatch(/<p lang="pt-BR">[^]*?<a href="[^"]+" rel="noopener">Curso: Introdução ao Tupik<\/a>[^]*?<\/p>/);
    expect(section).toContain('there is a free course');
    expect(section).toContain('há um curso gratuito');
    expect(section).toContain('href="/docs/security/"');
    expect(section).toContain('href="/docs/#guides"');
  });
});
