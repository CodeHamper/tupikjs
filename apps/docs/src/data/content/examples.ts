import { REPO_URL } from '../site';
import { l, type Localized } from '../i18n';
import { note, p, section, table, type ContentGuide } from '../guide-blocks';

/** Um app de exemplo em tupik-monorepo/examples/<name>. */
export interface ExampleApp {
  name: string;
  summary: Localized;
  /** Guias que o exemplo põe em prática. */
  docs: readonly string[];
}

export const exampleApps: readonly ExampleApp[] = [
  {
    name: 'minimal',
    summary: l('Node.js. Public routes with validated input, a typed error and one route that needs a signed-in user.', 'Node.js. Rotas públicas com entrada validada, um erro tipado e uma rota que exige usuário logado.'),
    docs: ['quickstart', 'security'],
  },
  {
    name: 'saas-workers-d1',
    summary: l(
      'Cloudflare Workers and D1. Session, CSRF, tenant, owner (BOLA), data classes, Argon2id, Durable Object rate limit, OpenAPI, typed client and data subject requests.',
      'Cloudflare Workers com D1. Sessão, CSRF, tenant, dono (BOLA), classes de dado, Argon2id, rate limit com Durable Object, OpenAPI, cliente tipado e pedidos do titular.',
    ),
    docs: ['recipes/multi-tenant', 'recipes/d1-drizzle', 'recipes/session-csrf'],
  },
  {
    name: 'webhooks',
    summary: l('Node.js. GitHub and Stripe signatures, replay window, delivery dedup and <code>Idempotency-Key</code>.', 'Node.js. Assinaturas do GitHub e do Stripe, janela contra replay, deduplicação de entrega e <code>Idempotency-Key</code>.'),
    docs: ['recipes/webhooks', 'middleware/webhook-signature', 'middleware/idempotency'],
  },
  {
    name: 'realtime',
    summary: l('Node.js. SSE that resumes from <code>Last-Event-ID</code> and WebSocket, both with client reconnection.', 'Node.js. SSE que retoma do <code>Last-Event-ID</code> e WebSocket, os dois com reconexão no cliente.'),
    docs: ['client'],
  },
  {
    name: 'hono-mount',
    summary: l('Any Hono runtime. A Tupik module inside an existing Hono app, with fallthrough to the Hono routes not moved yet.', 'Qualquer runtime do Hono. Um módulo Tupik dentro de um app Hono existente, com fallthrough para as rotas Hono ainda não migradas.'),
    docs: ['hono'],
  },
  {
    name: 'mcp-server',
    summary: l('Node.js. Routes as MCP tools: access applies, and <code>pii</code> and <code>health</code> fields never reach the model.', 'Node.js. Rotas como ferramentas MCP: o access vale, e campos <code>pii</code> e <code>health</code> nunca chegam ao modelo.'),
    docs: ['mcp', 'recipes/mcp'],
  },
];

const docLinks = (slugs: readonly string[]): string =>
  slugs.map((slug) => `<a href="/docs/${slug}/">/docs/${slug}/</a>`).join(', ');

export const examplesGuides: readonly ContentGuide[] = [
  {
    slug: 'examples',
    lead: l(
      'Six small, complete apps. Each one runs the same check in CI on Node 22 and 24: typecheck, tests, tupik audit with 0 errors, tupik fuzz with 0 failures and tupik-lint.',
      'Seis apps pequenos e completos. Cada um roda a mesma checagem no CI em Node 22 e 24: typecheck, testes, tupik audit com 0 erros, tupik fuzz com 0 falhas e tupik-lint.',
    ),
    sections: [
      section(
        l('The examples', 'Os exemplos'),
        table(
          l('Example apps', 'Apps de exemplo'),
          [l('Folder', 'Pasta'), l('What it shows', 'O que mostra'), l('Related guides', 'Guias relacionados')],
          exampleApps.map((app) => [`<code>examples/${app.name}</code>`, app.summary, docLinks(app.docs)]),
        ),
      ),
      section(
        l('Where to get the code', 'Onde pegar o código'),
        p(
          `The public repository is <a href="${REPO_URL}">github.com/CodeHamper/tupikjs</a>. It holds the code of every package, the examples and the site, and the packages are on npm as 1.0.0.`,
          `O repositório público é <a href="${REPO_URL}">github.com/CodeHamper/tupikjs</a>. Ele tem o código de todos os pacotes, os exemplos e o site, e os pacotes estão no npm como 1.0.0.`,
        ),
        p(
          'In a checkout of the monorepo, build the packages and run <code>pnpm --filter "./examples/*" check</code>, or <code>pnpm check</code> inside one example folder.',
          'Num checkout do monorepo, compile os pacotes e rode <code>pnpm --filter "./examples/*" check</code>, ou <code>pnpm check</code> dentro da pasta de um exemplo.',
        ),
        note(
          'The examples depend on the workspace packages; outside the monorepo, install the same packages from npm (<code>pnpm add @tupik/core</code>) and the code runs unchanged.',
          'Os exemplos dependem dos pacotes do workspace; fora do monorepo, instale os mesmos pacotes do npm (<code>pnpm add @tupik/core</code>) e o código roda igual.',
        ),
      ),
    ],
  },
];
