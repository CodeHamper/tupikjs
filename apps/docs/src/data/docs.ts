import { l, type Localized } from './i18n';
import { middlewareGuides } from './middleware-guides';

/** Grupos editoriais da documentação, na ordem em que aparecem na sidebar e no índice. */
export type DocSectionId = 'start' | 'security' | 'guides' | 'middleware' | 'packages' | 'ui-native' | 'reference';

/** Um grupo da navegação; 'order' define a posição entre os sete grupos. */
export interface DocSection {
  id: DocSectionId;
  title: Localized;
  order: number;
}

/** Uma entrada da navegação de documentação: slugs, títulos e ordem são a fonte única. */
export interface DocPage {
  slug: string;
  title: Localized;
  description: Localized;
  section: DocSectionId;
  order: number;
  /** false mantém a página fora do footer (filhos de middleware e receitas, por exemplo). */
  footer?: boolean;
}

export const docSections: readonly DocSection[] = [
  { id: 'start', order: 1, title: l('Start', 'Começar') },
  { id: 'security', order: 2, title: l('Security', 'Segurança') },
  { id: 'guides', order: 3, title: l('Guides', 'Guias') },
  { id: 'middleware', order: 4, title: l('Middleware', 'Middlewares') },
  { id: 'packages', order: 5, title: l('Packages', 'Pacotes') },
  { id: 'ui-native', order: 6, title: l('React Native', 'React Native') },
  { id: 'reference', order: 7, title: l('Reference', 'Referência') },
];

/** Título e descrição do índice /docs/ (página e imagem de compartilhamento). */
export const docsIndexMeta = {
  title: l('Documentation', 'Documentação'),
  /** Título da aba e dos resultados de busca. */
  pageTitle: l('Tupik documentation: guides, recipes and API reference', 'Documentação do Tupik: guias, receitas e referência de API'),
  description: l(
    'Tupik documentation: start, security, guides and recipes, middleware, packages, React Native and the API reference.',
    'Documentação do Tupik: começar, segurança, guias e receitas, middlewares, pacotes, React Native e a referência de API.',
  ),
} as const satisfies { title: Localized; pageTitle: Localized; description: Localized };

/** Atalho para declarar uma entrada; descrições curtas, sem travessão. */
const page = (
  section: DocSectionId,
  order: number,
  slug: string,
  title: Localized,
  description: Localized,
  footer?: false,
): DocPage => (footer === false ? { section, order, slug, title, description, footer } : { section, order, slug, title, description });

/** Guias, filhos de middleware (os de SaaS vêm de middleware-guides.ts), receitas e referência, na ordem da sidebar e do prev/next. */
export const docs: readonly DocPage[] = [
  page('start', 1, 'quickstart', l('Quickstart', 'Quickstart'), l(
    'Create an app with createApp, declare access on every route and answer your first request.',
    'Crie um app com createApp, declare access em toda rota e responda sua primeira requisição.',
  )),
  page('start', 2, 'examples', l('Examples', 'Exemplos'), l(
    'Six example apps: minimal API, SaaS on Workers and D1, webhooks, realtime, Hono mount and MCP server.',
    'Seis apps de exemplo: API mínima, SaaS no Workers com D1, webhooks, tempo real, montagem no Hono e servidor MCP.',
  )),
  page('security', 1, 'security', l('Security model', 'Modelo de segurança'), l(
    'Mandatory access, principal and owner (BOLA), data classes, the error catalog, pipeline order and the CI tools.',
    'Acesso obrigatório, principal e dono (BOLA), classes de dado, catálogo de erros, ordem do pipeline e as ferramentas de CI.',
  )),
  page('security', 2, 'audit', l('OpenAPI and tupik audit', 'OpenAPI e tupik audit'), l(
    'The route metadata becomes documentation and a CI gate.',
    'Os metadados das rotas viram documentação e gate de CI.',
  )),
  page('security', 3, 'security-testing', l('Authorization tests and fuzzing', 'Testes de autorização e fuzz'), l(
    'The access rules become tests. Hostile input shows whether anything leaks.',
    'As regras de acesso viram testes, e entradas hostis mostram se algum dado vaza.',
  ), false),
  page('security', 4, 'lint', l('Security lint', 'Lint de segurança'), l(
    'Static security analysis: injection, SSRF, path traversal, lookups without an owner check, leaky responses, weak cookies, CORS and crypto, hardcoded secrets.',
    'Análise estática: injeção, SSRF, path traversal, consultas sem dono, respostas que vazam dados, cookies, CORS e criptografia fracos, segredos no código.',
  ), false),
  page('security', 5, 'data-map', l('Personal data map', 'Mapa de dados pessoais'), l(
    'Which routes receive and return which personal data, generated from the code, plus data subject requests.',
    'Quais rotas recebem e devolvem quais dados pessoais, gerado a partir do código, além dos pedidos do titular.',
  ), false),
  page('security', 6, 'password', l('Password hashing', 'Hash de senha'), l(
    'Argon2id compiled to WebAssembly: one API on Workers, Node.js and Bun.',
    'Argon2id compilado para WebAssembly: a mesma API no Workers, Node.js e Bun.',
  ), false),
  page('guides', 1, 'router', l('Radix router', 'Roteador Radix'), l(
    'Understand the Radix Tree router and zero-allocation matching with matchInto().',
    'Entenda o roteador Radix Tree e o casamento sem alocação via matchInto().',
  ), false),
  page('guides', 2, 'schema', l('Schema & validation', 'Schema e validação'), l(
    'Validate input with Standard Schema v1 contracts and RFC 9457 errors.',
    'Valide entradas com contratos Standard Schema v1 e erros RFC 9457.',
  )),
  page('guides', 3, 'client', l('RPC client', 'Cliente RPC'), l(
    'Call typed routes with createTypedClient, including SSE and WebSockets.',
    'Chame rotas tipadas com createTypedClient, incluindo SSE e WebSockets.',
  )),
  page('guides', 4, 'openapi', l('OpenAPI 3.1', 'OpenAPI 3.1'), l(
    'Generate an OpenAPI 3.1 document from the routes of your app.',
    'Gere um documento OpenAPI 3.1 a partir das rotas do app.',
  )),
  page('guides', 5, 'performance', l('Performance', 'Desempenho'), l(
    'What the drivers do for you, synchronous validation, running on several cores, and how to measure.',
    'O que os drivers fazem por você, a validação síncrona, o uso de vários núcleos e como medir.',
  ), false),
  page('guides', 6, 'recipes/session-csrf', l('Recipe: sessions and CSRF', 'Receita: sessão e CSRF'), l(
    'Log in with a server session, bind CSRF to it, and let the principal feed access.',
    'Login com sessão no servidor, com o CSRF vinculado a ela e o principal alimentando as regras de acesso.',
  ), false),
  page('guides', 7, 'recipes/multi-tenant', l('Recipe: multi-tenant', 'Receita: multi-tenant'), l(
    'Each request gets one workspace, membership is verified, and queries are scoped to the tenant.',
    'Cada requisição recebe um workspace, o vínculo do usuário é conferido e as consultas ficam restritas ao tenant.',
  ), false),
  page('guides', 8, 'recipes/webhooks', l('Recipe: webhooks', 'Receita: webhooks'), l(
    'Signed webhooks with a timestamp window, delivery dedup and idempotent handlers.',
    'Webhooks assinados com janela de tempo, deduplicação de entrega e handlers idempotentes.',
  ), false),
  page('guides', 9, 'recipes/d1-drizzle', l('Recipe: D1 and Drizzle', 'Receita: D1 e Drizzle'), l(
    'Cloudflare D1 with Drizzle, validated bindings and owner checks in the query.',
    'Cloudflare D1 com Drizzle, bindings validados e checagem de dono dentro da consulta.',
  ), false),
  page('guides', 10, 'recipes/validators', l('Recipe: Zod and Valibot', 'Receita: Zod e Valibot'), l(
    'Use Zod or Valibot schemas, classify their fields and convert them to JSON Schema.',
    'Use schemas Zod ou Valibot, classifique os campos e converta-os para JSON Schema.',
  ), false),
  page('guides', 11, 'recipes/mcp', l('Recipe: MCP for agents', 'Receita: MCP para agentes'), l(
    'Expose chosen routes to AI agents with the same access rules and no personal data by default.',
    'Exponha rotas escolhidas a agentes de IA com as mesmas regras de acesso e sem dado pessoal por padrão.',
  ), false),
  page('guides', 12, 'migration', l('Migrating from Astro, Next.js, Hugo or Jekyll', 'Migrar do Astro, Next.js, Hugo ou Jekyll'), l(
    'What maps from Astro, Next.js, Hugo and Jekyll to Tupik Pages, what does not, and how to move one route family at a time.',
    'O que tem equivalente do Astro, do Next.js, do Hugo e do Jekyll no Tupik Pages, o que não tem, e como migrar uma família de rotas por vez.',
  ), false),
  {
    order: 9,
    slug: 'middleware',
    section: 'middleware',
    title: l('Middleware', 'Middlewares'),
    description: l(
      'How middleware attaches to routes and the pipeline order, with a focused guide for every shipped middleware.',
      'Como o middleware se liga às rotas e a ordem do pipeline, com um guia para cada middleware disponível.',
    ),
  },
  {
    order: 10,
    slug: 'middleware/cors',
    section: 'middleware',
    footer: false,
    title: l('CORS', 'CORS'),
    description: l(
      'Answer preflights and allow cross-origin requests with the cors middleware.',
      'Responda preflights e permita requisições de outras origens com o middleware cors.',
    ),
  },
  {
    order: 11,
    slug: 'middleware/rate-limit',
    section: 'middleware',
    footer: false,
    title: l('Rate limiting', 'Limite de requisições'),
    description: l(
      'Limit requests per key with a fixed window, a memory store or your own RateLimitStore.',
      'Limite requisições por chave com janela fixa, store em memória ou seu próprio RateLimitStore.',
    ),
  },
  {
    order: 12,
    slug: 'middleware/jwt',
    section: 'middleware',
    footer: false,
    title: l('JWT', 'JWT'),
    description: l(
      'Verify HMAC bearer tokens and expose claims through ctx.rawStore with the jwt middleware.',
      'Verifique tokens Bearer HMAC e exponha as claims em ctx.rawStore com o middleware jwt.',
    ),
  },
  {
    order: 13,
    slug: 'middleware/logger',
    section: 'middleware',
    footer: false,
    title: l('Request logger', 'Logger de requisições'),
    description: l(
      'Emit one structured JSON line per request with method, path, status and duration.',
      'Emita uma linha JSON estruturada por requisição com método, caminho, status e duração.',
    ),
  },
  {
    order: 14,
    slug: 'middleware/compress',
    section: 'middleware',
    footer: false,
    title: l('Compression', 'Compressão'),
    description: l(
      'Compress responses with CompressionStream while respecting negotiation and cache headers.',
      'Comprima respostas com CompressionStream respeitando negociação e headers de cache.',
    ),
  },
  {
    order: 15,
    slug: 'middleware/helmet',
    section: 'middleware',
    footer: false,
    title: l('Helmet', 'Helmet'),
    description: l(
      'Add security headers without overwriting values your app already set.',
      'Adicione headers de segurança sem sobrescrever valores que o app já definiu.',
    ),
  },
  {
    order: 16,
    slug: 'middleware/request-id',
    section: 'middleware',
    footer: false,
    title: l('Request ID', 'ID de requisição'),
    description: l(
      'Propagate one request id through a response header and ctx.rawStore, using a trusted-header policy.',
      'Propague um id de requisição por um header de resposta e pelo ctx.rawStore, com uma política de header confiável.',
    ),
  },
  {
    order: 17,
    slug: 'middleware/cookies',
    section: 'middleware',
    footer: false,
    title: l('Cookies', 'Cookies'),
    description: l(
      'Parse incoming cookies and serialize Set-Cookie values with the cookies middleware and helpers.',
      'Leia cookies de entrada e serialize valores Set-Cookie com o middleware cookies e seus helpers.',
    ),
  },
  {
    order: 18,
    slug: 'middleware/timing',
    section: 'middleware',
    footer: false,
    title: l('Server-Timing', 'Server-Timing'),
    description: l(
      'Add one Server-Timing duration to the response header, or append to a value already set.',
      'Adicione uma duração Server-Timing ao header de resposta, ou anexe a um valor já definido.',
    ),
  },
  {
    order: 19,
    slug: 'middleware/csrf',
    section: 'middleware',
    footer: false,
    title: l('CSRF', 'CSRF'),
    description: l(
      'Protect state-changing routes with a signed double-submit token cookie and header.',
      'Proteja rotas que mudam estado com um token double-submit assinado em cookie e header.',
    ),
  },
  ...middlewareGuides.map(
    (guide, index): DocPage => ({
      order: 20 + index,
      slug: `middleware/${guide.slug}`,
      section: 'middleware',
      footer: false,
      title: guide.title,
      description: guide.description,
    }),
  ),
  page('packages', 1, 'node', l('Node.js', 'Node.js'), l(
    'Serve the app with the native HTTP driver from @tupik/node, WebSocket upgrade included.',
    'Sirva o app com o driver HTTP nativo do @tupik/node, com upgrade de WebSocket.',
  )),
  page('packages', 2, 'edge-bun', l('Edge & Bun', 'Edge e Bun'), l(
    'Reuse the same app on Cloudflare Workers, Deno, Fastly Compute and Bun without Request adapters.',
    'Reuse o mesmo app em Cloudflare Workers, Deno, Fastly Compute e Bun sem adaptadores de Request.',
  ), false),
  page('packages', 3, 'hono', l('Inside Hono', 'Dentro do Hono'), l(
    'Mount a Tupik app in an existing Hono app and migrate one route at a time.',
    'Monte um app Tupik num app Hono que já existe e migre uma rota de cada vez.',
  ), false),
  page('packages', 4, 'env', l('Validated environment', 'Ambiente validado'), l(
    'Declare variables, secrets and bindings once. If one is missing, Node.js, Bun and Deno stop at startup, and Workers answer 500.',
    'Declare variáveis, segredos e bindings uma vez. Se algum faltar, Node.js, Bun e Deno param na inicialização, e o Workers responde 500.',
  ), false),
  page('packages', 5, 'infra', l('Infra', 'Infra'), l(
    'Storage, structured JSON logger with redaction and OpenTelemetry helpers from @tupik/infra.',
    'Storage, logger JSON estruturado com redação e helpers OpenTelemetry do @tupik/infra.',
  ), false),
  page('packages', 6, 'mcp', l('MCP server', 'Servidor MCP'), l(
    'Routes become tools for AI agents, with the same access rules and no personal data by default.',
    'As rotas viram ferramentas para agentes de IA, com as mesmas regras de acesso e sem dado pessoal por padrão.',
  ), false),
  page('packages', 7, 'pages', l('Pages', 'Pages'), l(
    'Preact pages and islands on Tupik routes. Every page declares access, and loader data is trimmed to the declared props. Preview.',
    'Páginas Preact e ilhas sobre rotas Tupik. Toda página declara o acesso, e os dados do loader são reduzidos às props declaradas. Prévia.',
  ), false),
  page('packages', 8, 'markdown', l('Markdown', 'Markdown'), l(
    'Turn Markdown into safe HTML in one call, with no extra package. It supports CommonMark and GFM, uses an HTML allowlist and creates GitHub-style heading ids.',
    'Converta Markdown em HTML seguro numa chamada, sem pacote extra. Suporta CommonMark e GFM, usa lista de HTML liberado e gera ids de título no estilo do GitHub.',
  ), false),
  page('packages', 9, 'mobile', l('Mobile app with Tupik', 'App mobile com Tupik'), l(
    'Create an Expo app with the mobile template: session, live events, deep links and signed builds on your own GitHub Actions.',
    'Crie um app Expo com o template mobile: sessão, eventos ao vivo, deep links e builds assinados no seu próprio GitHub Actions.',
  ), false),
  page('packages', 10, 'mobile-updates', l('Over-the-air updates', 'Atualizações pelo ar'), l(
    'Run your own update server for a React Native app: publish from GitHub Actions, roll out by percentage and roll back in one request.',
    'Rode o seu servidor de atualizações para um app React Native: publique pelo GitHub Actions, libere por porcentagem e desfaça com uma requisição.',
  ), false),
  page('packages', 11, 'ui-react', l('Tupik UI in React and Next.js', 'Tupik UI em React e Next.js'), l(
    'Use the Tupik UI in React and the Next.js App Router: CSS layers next to Tailwind, scripts loaded once, modals, form errors and data tables.',
    'Use o Tupik UI em React e no App Router do Next.js: camadas CSS ao lado do Tailwind, scripts carregados uma vez, modais, erros e tabelas de dados.',
  ), false),
  page('ui-native', 1, 'ui-native', l('Tupik UI for React Native', 'Tupik UI para React Native'), l(
    'Install @tupik/ui-native in an Expo or React Native app, set up the theme at the root and write the first screen.',
    'Instale o @tupik/ui-native num app Expo ou React Native, prepare o tema na raiz e escreva a primeira tela.',
  )),
  page('ui-native', 2, 'ui-native/components', l('React Native components', 'Componentes React Native'), l(
    'The 25 components of @tupik/ui-native by task, the hooks, a list with its states and a confirmation dialog.',
    'Os 25 componentes do @tupik/ui-native por tarefa, os hooks, uma lista com seus estados e um diálogo de confirmação.',
  ), false),
  page('ui-native', 3, 'ui-native/forms', l('Forms in React Native', 'Formulários no React Native'), l(
    'Validate a React Native form with a Standard Schema, show one error per field, pick dates and report the result.',
    'Valide um formulário React Native com Standard Schema, mostre um erro por campo, escolha datas e informe o resultado.',
  ), false),
  page('ui-native', 4, 'ui-native/theme', l('Theme and brands', 'Tema e marcas'), l(
    'Light and dark schemes, six brands or your own, semantic colours, spacing and styles in @tupik/ui-native.',
    'Tema claro e escuro, seis marcas ou a sua, cores semânticas, espaços e estilos no @tupik/ui-native.',
  ), false),
  page('ui-native', 5, 'ui-native/icons', l('Icons in React Native', 'Ícones no React Native'), l(
    'Draw the 277 Tupik UI icons with react-native-svg, an optional peer, and see what the app shows without it.',
    'Desenhe os 277 ícones do Tupik UI com o react-native-svg, um peer opcional, e veja o que o app mostra sem ele.',
  ), false),
  page('ui-native', 6, 'ui-native/motion', l('Motion in React Native', 'Movimento no React Native'), l(
    'What moves in @tupik/ui-native, the usePresence and usePressScale hooks and how reduced motion is respected.',
    'O que se move no @tupik/ui-native, os hooks usePresence e usePressScale e como o movimento reduzido é respeitado.',
  ), false),
  page('ui-native', 7, 'ui-native/accessibility', l('Accessibility and limits', 'Acessibilidade e limites'), l(
    'What @tupik/ui-native does for screen readers, what is left to you, what was not tried on a device and the known limits.',
    'O que o @tupik/ui-native faz pelos leitores de tela, o que fica com você, o que falta testar num aparelho e os limites.',
  ), false),
  page('ui-native', 8, 'ui-native/reference', l('Component reference', 'Referência dos componentes'), l(
    'Every prop of the 25 components of @tupik/ui-native and of its theme: type, default, usage and accessibility.',
    'Todas as props dos 25 componentes do @tupik/ui-native e do tema: tipo, padrão, uso e acessibilidade.',
  ), false),
  page('ui-native', 9, 'ui-native/agents', l('Rules for coding agents', 'Regras para agentes de código'), l(
    'How to write React Native screens with @tupik/ui-native: which component to use, design rules, forms and a checklist.',
    'Como escrever telas React Native com o @tupik/ui-native: qual componente usar, regras de design, formulários e conferência.',
  ), false),
  page('reference', 1, 'api', l('API reference', 'Referência de API'), l(
    'Public exports of every @tupik/* package, read from each src/index.ts.',
    'Exports públicos de todos os pacotes @tupik/*, lidos de cada src/index.ts.',
  )),
  page('reference', 2, 'support', l('Support and stability', 'Suporte e estabilidade'), l(
    'Semver for the 1.x core and the rules for packages on 0.x. Also covers the runtimes and how each one is verified, the releases, and where to report problems.',
    'Semver para o core 1.x e as regras dos pacotes na 0.x. Também cobre os runtimes e como cada um é verificado, as versões e onde reportar problemas.',
  )),
];

/** Entradas de topo do footer; filhos de middleware usam footer: false. */
export const footerDocs = docs.filter((doc) => doc.footer !== false);
