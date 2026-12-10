// The marketplace templates: one generated folder per entry. `args` is what the create-tupik CLI is called with;
// the rest is metadata for templates/<slug>/template.json and templates/README.md.

export const TEMPLATES = [
  {
    slug: 'api-node',
    kind: 'api',
    runtime: 'node',
    args: ['--template', 'node'],
    deploy: ['docker', 'railway', 'render', 'fly', 'vercel'],
    image: null,
    title: { en: 'Node.js API', pt: 'API em Node.js' },
    summary: {
      en: 'A typed REST API on Node.js with a public route, an authenticated route and a route contract.',
      pt: 'Uma API REST tipada em Node.js com rota pública, rota autenticada e contrato de rotas.',
    },
    tags: ['api', 'node', 'rest', 'typescript'],
  },
  {
    slug: 'api-bun',
    kind: 'api',
    runtime: 'bun',
    args: ['--template', 'bun'],
    deploy: ['docker', 'railway', 'render', 'fly'],
    image: null,
    title: { en: 'Bun API', pt: 'API em Bun' },
    summary: {
      en: 'The typed Tupik API served by Bun, with the same routes and route contract.',
      pt: 'A API tipada do Tupik servida pelo Bun, com as mesmas rotas e contrato de rotas.',
    },
    tags: ['api', 'bun', 'rest', 'typescript'],
  },
  {
    slug: 'api-workers',
    kind: 'api',
    runtime: 'workers',
    args: ['--template', 'workers'],
    deploy: ['cloudflare'],
    image: null,
    title: { en: 'Cloudflare Workers API', pt: 'API no Cloudflare Workers' },
    summary: {
      en: 'A typed API on Cloudflare Workers with Wrangler configured for the deploy button.',
      pt: 'Uma API tipada no Cloudflare Workers com Wrangler configurado para o botão de deploy.',
    },
    tags: ['api', 'cloudflare', 'workers', 'typescript'],
  },
  {
    slug: 'minimal',
    kind: 'api',
    runtime: 'node',
    args: ['--example', 'minimal'],
    deploy: ['docker', 'railway', 'render', 'fly', 'vercel'],
    image: 'examples/minimal/docs/terminal.svg',
    title: { en: 'Minimal API', pt: 'API mínima' },
    summary: {
      en: 'The smallest useful Tupik app: a book catalog, typed errors and one authenticated route.',
      pt: 'O app Tupik útil mínimo: catálogo de livros, erros tipados e uma rota autenticada.',
    },
    tags: ['api', 'minimal', 'node', 'typescript'],
  },
  {
    slug: 'webhooks',
    kind: 'api',
    runtime: 'node',
    args: ['--example', 'webhooks'],
    deploy: ['docker', 'railway', 'render', 'fly', 'vercel'],
    env: ['GITHUB_WEBHOOK_SECRET', 'STRIPE_WEBHOOK_SECRET', 'MERCHANT_KEY_HASH'],
    image: 'examples/webhooks/docs/terminal.svg',
    title: { en: 'Signed webhooks', pt: 'Webhooks assinados' },
    summary: {
      en: 'GitHub and Stripe webhook endpoints with signature checks, replay windows and delivery dedup.',
      pt: 'Endpoints de webhook do GitHub e do Stripe com verificação de assinatura, janela de replay e deduplicação de entregas.',
    },
    tags: ['webhooks', 'security', 'node', 'typescript'],
  },
  {
    slug: 'realtime',
    kind: 'realtime',
    runtime: 'node',
    args: ['--example', 'realtime'],
    deploy: ['docker', 'railway', 'render', 'fly'],
    image: 'examples/realtime/docs/terminal.svg',
    title: { en: 'Realtime SSE and WebSocket', pt: 'Tempo real com SSE e WebSocket' },
    summary: {
      en: 'Server-Sent Events with resume and a native WebSocket, consumed by a reconnecting client.',
      pt: 'Server-Sent Events com retomada e um WebSocket nativo, consumidos por um cliente que reconecta.',
    },
    tags: ['realtime', 'sse', 'websocket', 'node'],
  },
  {
    slug: 'mcp-server',
    kind: 'ai',
    runtime: 'node',
    args: ['--example', 'mcp-server'],
    deploy: ['docker', 'railway', 'render', 'fly', 'vercel'],
    image: 'examples/mcp-server/docs/terminal.svg',
    title: { en: 'MCP server', pt: 'Servidor MCP' },
    summary: {
      en: 'Turns the route contract into MCP tools while access rules keep health data away from the model.',
      pt: 'Transforma o contrato de rotas em ferramentas MCP enquanto as regras de acesso mantêm dados de saúde longe do modelo.',
    },
    tags: ['ai', 'mcp', 'node', 'typescript'],
  },
  {
    slug: 'site-landing',
    kind: 'site',
    runtime: 'workers',
    args: ['--template', 'pages', '--theme', 'landing'],
    deploy: ['cloudflare', 'docker', 'railway', 'render', 'fly'],
    image: 'scripts/templates/previews/site-landing.png',
    demo: 'https://tupik-site-landing.codehamper.workers.dev',
    title: { en: 'Landing page', pt: 'Landing page' },
    summary: {
      en: 'A Preact SSR landing page with islands, pricing and an authenticated account page.',
      pt: 'Uma landing page com SSR em Preact, islands, preços e uma página de conta autenticada.',
    },
    tags: ['site', 'preact', 'ssr', 'landing'],
  },
  {
    slug: 'site-blog',
    kind: 'site',
    runtime: 'workers',
    args: ['--template', 'pages', '--theme', 'blog'],
    deploy: ['cloudflare', 'docker', 'railway', 'render', 'fly'],
    image: 'scripts/templates/previews/site-blog.png',
    demo: 'https://tupik-site-blog.codehamper.workers.dev',
    title: { en: 'Blog', pt: 'Blog' },
    summary: {
      en: 'A Preact SSR blog with a post list, post pages and secret fields cut before render.',
      pt: 'Um blog com SSR em Preact, lista de posts, páginas de post e campos secretos cortados antes da renderização.',
    },
    tags: ['site', 'preact', 'ssr', 'blog'],
  },
  {
    slug: 'site-docs',
    kind: 'site',
    runtime: 'workers',
    args: ['--template', 'pages', '--theme', 'docs'],
    deploy: ['cloudflare', 'docker', 'railway', 'render', 'fly'],
    image: 'scripts/templates/previews/site-docs.png',
    demo: 'https://tupik-site-docs.codehamper.workers.dev',
    title: { en: 'Documentation site', pt: 'Site de documentação' },
    summary: {
      en: 'A Preact SSR docs site with sidebar navigation, previous and next links and a feedback island.',
      pt: 'Um site de documentação com SSR em Preact, navegação lateral, links anterior e próximo e uma island de feedback.',
    },
    tags: ['site', 'preact', 'ssr', 'docs'],
  },
  {
    slug: 'site-dashboard',
    kind: 'site',
    runtime: 'workers',
    args: ['--template', 'pages', '--theme', 'dashboard'],
    deploy: ['cloudflare', 'docker', 'railway', 'render', 'fly'],
    image: 'scripts/templates/previews/site-dashboard.png',
    demo: 'https://tupik-site-dashboard.codehamper.workers.dev',
    title: { en: 'Dashboard', pt: 'Dashboard' },
    summary: {
      en: 'A Preact SSR app dashboard with stats, charts, tables, a board, an inbox and settings, using every Tupik UI component.',
      pt: 'Um dashboard com SSR em Preact, indicadores, gráficos, tabelas, quadro, caixa de entrada e configurações, usando todos os componentes do Tupik UI.',
    },
    tags: ['site', 'preact', 'ssr', 'dashboard'],
  },
];

export const RUNTIME_LABEL = {
  node: 'Node.js',
  bun: 'Bun',
  workers: 'Cloudflare Workers',
};

export const TARGET_LABEL = {
  docker: 'Docker',
  railway: 'Railway',
  render: 'Render',
  fly: 'Fly',
  vercel: 'Vercel',
  cloudflare: 'Cloudflare',
};

/** `npm create tupik@latest my-app -- --template node`, the command shown on the marketplace page. */
export function createCommand(spec) {
  const directory = spec.kind === 'site' ? 'my-site' : 'my-app';
  return ['npm create tupik@latest', directory, '--', ...spec.args].join(' ');
}
