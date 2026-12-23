import { BENCHMARK, BENCHMARK_RESULTS } from './benchmark-results';
import { measured } from './framework';
import { l, type Localized } from './i18n';
import type { Benefit, CatalogItem, Fact, Heading, LandingLink } from './landing';
import { catalogGroups } from './package-pages/catalog';
import { publicPackages } from './packages';
import { NPM_ORG_URL, REPO_URL } from './site';
import { UI_VERSION } from './ui';

/**
 * Home (/): a página que diz o que é o Tupik, para quem serve e por que escolher. Todo número vem de um dado do
 * repositório (pacotes, medições de data/framework.ts, benchmark de build), nunca digitado aqui. Textos sem travessão.
 */

const same = (text: string): Localized => l(text, text);

export const homeHero = {
  /** Aviso acima do título: a novidade mais recente da família. */
  pill: { badge: l('New', 'Novo'), label: l(`Tupik UI ${UI_VERSION} is on npm`, `Tupik UI ${UI_VERSION} está no npm`), href: '/ui/' },
  title: l('The TypeScript web framework', 'O framework web TypeScript'),
  accent: l('that is secure by default.', 'seguro por padrão.'),
  lead: l(
    'Tupik is an open-source toolkit for web apps in TypeScript: typed APIs with the access rules in the route, static and server-rendered sites, and a CSS design system. The core has zero dependencies and the same app runs on Node.js, Bun, Deno, Cloudflare Workers and Fastly.',
    'Tupik é um conjunto open source para apps web em TypeScript: APIs tipadas com as regras de acesso na rota, sites estáticos e renderizados no servidor, e um sistema de design em CSS. O core tem zero dependências e o mesmo app roda em Node.js, Bun, Deno, Cloudflare Workers e Fastly.',
  ),
  note: l(
    'For teams that ship APIs and sites in TypeScript and want the rules checked by the compiler and by CI, whether people or AI agents write the code.',
    'Para times que publicam APIs e sites em TypeScript e querem as regras conferidas pelo compilador e pelo CI, seja o código escrito por pessoas ou por agentes de IA.',
  ),
  primary: { label: l('Get started', 'Começar'), href: '/docs/quickstart/' },
  secondary: { label: l('Read the docs', 'Ler a documentação'), href: '/docs/' },
  install: 'npm create tupik@latest',
  links: [
    { label: same('GitHub'), href: REPO_URL },
    { label: same('npm'), href: NPM_ORG_URL },
    { label: l('Templates', 'Templates'), href: '/examples/' },
  ] satisfies readonly LandingLink[],
} as const;

/**
 * Mascote do herói da home (Tupã + quick): imagem em public/, WebP em dois tamanhos e PNG de reserva.
 * width/height são os da imagem de 640px e reservam o espaço antes de carregar.
 */
export const homeMascot = {
  alt: l(
    'Tupik mascot: a futuristic thunder hero with a circuit headdress, running forward among lightning bolts and clouds.',
    'Mascote do Tupik: um herói futurista do trovão com cocar de circuitos, correndo para a frente entre raios e nuvens.',
  ),
  webp: [
    { src: '/mascot-tupa-360.webp', width: 360 },
    { src: '/mascot-tupa-640.webp', width: 640 },
  ],
  png: '/mascot-tupa-640.png',
  width: 640,
  height: 731,
} as const;

/** Onde o mesmo app roda; cada nome leva ao guia do runtime. */
export const homeRuntimes: readonly LandingLink[] = [
  { label: same('Node.js'), href: '/docs/node/' },
  { label: same('Bun'), href: '/packages/bun/' },
  { label: same('Deno'), href: '/docs/edge-bun/' },
  { label: same('Cloudflare Workers'), href: '/packages/edge/' },
  { label: same('Fastly Compute'), href: '/docs/support/' },
];

/** Uma medição de data/framework.ts, achada pelo trecho do rótulo (falha no build se o rótulo mudar). */
function measuredFact(labelPart: string): Fact {
  const found = measured.find((fact) => fact.label.en.includes(labelPart));
  if (found === undefined) throw new Error(`home: no measured fact matches "${labelPart}"`);
  return found;
}

const PACKAGE_COUNT = publicPackages.length;

/** Números da home: cada um com a condição em que foi medido ou contado. */
export const homeFacts: readonly Fact[] = [
  measuredFact('runtime dependencies'),
  measuredFact('@tupik/core ESM'),
  measuredFact('RadixRouter.match()'),
  measuredFact('tests passing'),
  {
    value: same(String(PACKAGE_COUNT)),
    label: l('packages on npm, each installs on its own', 'pacotes no npm, cada um instala sozinho'),
    condition: same('ls packages/*/package.json'),
  },
  {
    value: same(String(homeRuntimes.length)),
    label: l('runtimes for the same app, three of them tested in CI on every push', 'runtimes para o mesmo app, três deles testados no CI a cada push'),
    condition: l('Node.js · Bun · Workers · Deno · Fastly', 'Node.js · Bun · Workers · Deno · Fastly'),
  },
];

export const productHeading: Heading = {
  eyebrow: l('What you get', 'O que você recebe'),
  title: l('Three products, one set of rules.', 'Três produtos, um conjunto de regras.'),
  lead: l(
    'Each one installs and works alone. Together they cover a web app from the API to the screen.',
    'Cada um instala e funciona sozinho. Juntos, cobrem um app web da API à tela.',
  ),
};

export const benefitHeading: Heading = {
  eyebrow: l('Why Tupik', 'Por que Tupik'),
  title: l('What usually depends on someone remembering is decided by the framework.', 'O que costuma depender de alguém lembrar fica decidido pelo framework.'),
  lead: l(
    'Seven reasons teams pick Tupik, each one linked to the page that proves it.',
    'Sete motivos para escolher o Tupik, cada um ligado à página que o comprova.',
  ),
};

export const homeBenefits: readonly Benefit[] = [
  {
    id: 'secure',
    icon: 'lock',
    wide: true,
    title: l('Secure by default, not by review', 'Seguro por padrão, não por revisão'),
    text: l(
      'Every route declares who may call it, and a route without `access` does not compile. An owner rule answers 404 for the record of someone else, undeclared and `secret` fields are cut from the data a handler returns, and `pii` and `health` fields are masked in traces and flagged by the audit.',
      'Toda rota declara quem pode chamá-la, e uma rota sem `access` não compila. A regra de dono responde 404 para o registro de outra pessoa, campos não declarados e `secret` saem dos dados que o handler devolve, e campos `pii` e `health` são mascarados nos traces e apontados pela auditoria.',
    ),
    href: '/docs/security/',
    links: [
      { href: '/docs/audit/', label: same('tupik audit') },
      { href: '/docs/security-testing/', label: same('tupik fuzz') },
      { href: '/docs/lint/', label: same('tupik-lint') },
    ],
  },
  {
    id: 'typed',
    icon: 'code',
    title: l('Typed from the route to the client', 'Tipado da rota ao cliente'),
    text: l(
      'One schema validates the input, shapes the response, types the RPC client and writes the OpenAPI 3.1 document. Any Standard Schema v1 library works, Zod and Valibot included.',
      'Um schema valida a entrada, corta a resposta, tipa o cliente RPC e escreve o documento OpenAPI 3.1. Qualquer biblioteca Standard Schema v1 serve, Zod e Valibot incluídas.',
    ),
    href: '/docs/schema/',
    links: [
      { href: '/docs/client/', label: l('RPC client', 'Cliente RPC') },
      { href: '/docs/openapi/', label: same('OpenAPI 3.1') },
    ],
  },
  {
    id: 'small',
    icon: 'package',
    title: l('Zero dependencies in the core', 'Zero dependências no core'),
    text: l(
      '`@tupik/core` has no runtime dependency, no decorators and no reflection: native ESM that stays under a size limit in CI. Install only the packages you use.',
      'O `@tupik/core` não tem dependência de runtime, decorators nem reflexão: ESM nativo que fica abaixo de um limite de tamanho no CI. Instale só os pacotes que usar.',
    ),
    href: '/packages/core/',
  },
  {
    id: 'anywhere',
    icon: 'globe',
    title: l('One app on every runtime', 'Um app em todo runtime'),
    text: l(
      'The app is one `fetch` handler. Serve it on Node.js, Bun, Deno, Cloudflare Workers or Fastly by changing the adapter, not the routes.',
      'O app é um handler `fetch`. Sirva no Node.js, Bun, Deno, Cloudflare Workers ou Fastly trocando o adaptador, não as rotas.',
    ),
    href: '/framework/#runtimes',
  },
  {
    id: 'fast',
    icon: 'zap',
    title: l('Measured, not promised', 'Medido, não prometido'),
    text: l(
      'A Radix Tree router with a latency limit in CI, and benchmarks that come with the command, the machine and the date. Run them and compare.',
      'Um roteador Radix Tree com limite de latência no CI, e benchmarks que vêm com o comando, a máquina e a data. Rode e compare.',
    ),
    href: '/benchmarks/',
  },
  {
    id: 'dx',
    icon: 'terminal',
    title: l('From zero to a checked app in one command', 'Do zero a um app conferido em um comando'),
    text: l(
      '`npm create tupik@latest` writes the app, the audit scripts, the contract baseline and the files your agent reads. One `npm run check` runs the typecheck, the contract check and the audit.',
      'O `npm create tupik@latest` escreve o app, os scripts de auditoria, a base de contrato e os arquivos que o seu agente lê. Um `npm run check` roda o typecheck, a checagem de contrato e a auditoria.',
    ),
    href: '/packages/create-tupik/',
  },
  {
    id: 'agents',
    icon: 'sparkle',
    wide: true,
    title: l('Ready for AI agents', 'Pronto para agentes de IA'),
    text: l(
      'New projects come with AGENTS.md, every guide ships as Markdown and llms.txt, and `@tupik/mcp` turns the routes you choose into MCP tools under the same access rules, with no personal data by default. The rules hold even when an agent writes the handler.',
      'Projetos novos vêm com AGENTS.md, todo guia sai em Markdown e llms.txt, e o `@tupik/mcp` transforma as rotas que você escolher em ferramentas MCP com as mesmas regras de acesso, sem dado pessoal por padrão. As regras valem mesmo quando um agente escreve o handler.',
    ),
    href: '/docs/mcp/',
    links: [
      { href: '/llms.txt', label: same('llms.txt') },
      { href: '/ui/docs/ai-agents/', label: l('UI rules for agents', 'Regras da UI para agentes') },
    ],
  },
];

export const routeShowcase = {
  heading: {
    eyebrow: l('The route is the contract', 'A rota é o contrato'),
    title: l('Access, validation and errors in one place.', 'Acesso, validação e erros num lugar só.'),
    lead: l(
      'No decorators and no reflection: a route is a plain object the compiler can check.',
      'Sem decorators e sem reflexão: uma rota é um objeto simples que o compilador confere.',
    ),
  } satisfies Heading,
  more: { label: l('See the security model', 'Ver o modelo de segurança'), href: '/docs/security/' },
} as const;

/** O cliente tipado chamando a rota do exemplo ao lado (mesmo app, mesmos códigos de erro). */
export const clientExample = `import { createTypedClient } from '@tupik/client';
import type { app } from './server';

const api = createTypedClient<typeof app>({ baseUrl: 'https://api.example.dev' });

// «path, params and response inferred from the route|caminho, params e resposta inferidos da rota»
const result = await api.get('/notes/:id', { params: { id: '42' } });

if (result.ok) console.log(result.data.title);
else if (result.kind === 'problem') {
  // «the declared errors plus the access codes, as a union|os erros declarados mais os códigos de acesso, numa união»
  console.log(result.error.code); // 'NOTE_GONE' | 'NOTE_LOCKED' | 'NOT_FOUND' | ...
}`;

export const clientShowcase = {
  heading: {
    eyebrow: l('End-to-end types', 'Tipos de ponta a ponta'),
    title: l('The client already knows the route.', 'O cliente já conhece a rota.'),
    lead: l(
      'Import the type of the app, not generated code. Rename a field on the server and the client stops compiling.',
      'Importe o tipo do app, não código gerado. Renomeie um campo no servidor e o cliente para de compilar.',
    ),
  } satisfies Heading,
  points: [
    l('Paths, params, body and response are inferred from the registered routes.', 'Caminhos, params, body e resposta são inferidos das rotas registradas.'),
    l('Errors arrive as typed codes in RFC 9457 `problem+json`, not as strings to parse.', 'Erros chegam como códigos tipados em `problem+json` (RFC 9457), não como texto para interpretar.'),
    l('The same routes write the OpenAPI 3.1 document, and CI fails on a breaking change.', 'As mesmas rotas escrevem o documento OpenAPI 3.1, e o CI falha numa mudança que quebra o contrato.'),
  ],
  more: { label: l('Read the client guide', 'Ler o guia do cliente'), href: '/docs/client/' },
} as const;

/** Pacotes em volta da rota, na ordem em que um app costuma precisar deles. */
const ECOSYSTEM = ['@tupik/client', '@tupik/openapi', '@tupik/middleware', '@tupik/testing', '@tupik/mcp', '@tupik/env', '@tupik/password', '@tupik/lint'];

const catalogItems = catalogGroups.flatMap((group) => group.items);

export const ecosystem: readonly CatalogItem[] = ECOSYSTEM.map((name) => {
  const found = catalogItems.find((entry) => entry.name === name);
  if (found === undefined) throw new Error(`home: ${name} is not in the package catalog`);
  return found;
});

export const ecosystemHeading: Heading = {
  eyebrow: l('The ecosystem', 'O ecossistema'),
  title: l('Everything around the route, already built.', 'Tudo em volta da rota, já pronto.'),
  lead: l(
    `${PACKAGE_COUNT} packages on one release line. Add the client, the docs, the middleware and the tests when the app needs them.`,
    `${PACKAGE_COUNT} pacotes numa linha de versões. Some o cliente, a documentação, os middlewares e os testes quando o app precisar.`,
  ),
};

export const ecosystemMore: readonly LandingLink[] = [
  { label: l(`All ${PACKAGE_COUNT} packages`, `Todos os ${PACKAGE_COUNT} pacotes`), href: '/packages/' },
  { label: l('Runtime adapters', 'Adaptadores de runtime'), href: '/packages/#runtimes' },
  { label: l('API reference', 'Referência de API'), href: '/docs/api/' },
];

/** Etapa do "comece em três passos": um título, uma frase e o comando ou trecho real. */
export interface StartStep {
  readonly id: string;
  readonly name: Localized;
  readonly body: Localized;
  readonly code: string;
  readonly label: string;
}

export const startHeading: Heading = {
  eyebrow: l('Get started', 'Comece agora'),
  title: l('Running in three steps.', 'Rodando em três passos.'),
  lead: l(
    'Node.js 22.12 or newer and TypeScript. The generator only writes files; you run the install.',
    'Node.js 22.12 ou mais novo e TypeScript. O gerador só escreve arquivos; quem roda o install é você.',
  ),
};

export const startSteps: readonly StartStep[] = [
  {
    id: 'create',
    name: l('Create the project', 'Crie o projeto'),
    body: l(
      'Pick the runtime: `node`, `bun`, `workers` or a `pages` site.',
      'Escolha o runtime: `node`, `bun`, `workers` ou um site `pages`.',
    ),
    code: 'pnpm create tupik my-api --template node',
    label: 'terminal',
  },
  {
    id: 'run',
    name: l('Install and run', 'Instale e rode'),
    body: l(
      'The dev server starts with a public route and one behind login.',
      'O servidor de desenvolvimento sobe com uma rota pública e uma atrás de login.',
    ),
    code: 'cd my-api && pnpm install && pnpm dev',
    label: 'terminal',
  },
  {
    id: 'route',
    name: l('Declare your route', 'Declare a sua rota'),
    body: l(
      '`access` is required, and `ctx.principal` is typed by it.',
      '`access` é obrigatório, e o `ctx.principal` é tipado por ele.',
    ),
    code: `const me = createModule('/me').get('/', {
  access: 'authenticated',
  handler: (ctx) => ({ id: ctx.principal.id }),
});`,
    label: 'src/app.ts',
  },
];

export const startMore: readonly LandingLink[] = [
  { label: l('Follow the quickstart', 'Seguir o quickstart'), href: '/docs/quickstart/' },
  { label: l('Start from a template', 'Começar por um template'), href: '/examples/' },
];

/** Linha da tabela de prova: o benchmark de build publicado em /benchmarks/. */
export interface BuildRow {
  readonly id: string;
  readonly label: string;
  readonly version: string;
  /** Tempo de cada rodada, em ms, na ordem em que aconteceram. */
  readonly buildMs: readonly number[];
  readonly totalBytes: number;
  readonly jsBytes: number;
}

export const buildRows: readonly BuildRow[] = BENCHMARK_RESULTS.map((result) => ({
  id: result.id,
  label: result.label,
  version: result.versions[0]?.version ?? '',
  buildMs: result.buildMs,
  totalBytes: result.bytes.total,
  jsBytes: result.bytes.js,
}));

/** O Tupik medido, por extenso: `@tupik/pages 0.11.0, @tupik/core 1.12.0 (commit abc1234)`. */
const tupikTested = `${BENCHMARK.tupik.map((item) => `${item.name} ${item.version}`).join(', ')} (commit ${BENCHMARK.commit})`;

export const proof = {
  heading: {
    eyebrow: l('Proof', 'Prova'),
    title: l('The same site, built by three tools.', 'O mesmo site, construído por três ferramentas.'),
    lead: l(
      `One ${BENCHMARK.pages}-page site with ${BENCHMARK.posts} Markdown posts, built by Tupik Pages, Astro and Next.js on the same machine. The fixtures and the script are in the repository.`,
      `Um site de ${BENCHMARK.pages} páginas com ${BENCHMARK.posts} posts em Markdown, construído pelo Tupik Pages, pelo Astro e pelo Next.js na mesma máquina. As fixtures e o script estão no repositório.`,
    ),
  } satisfies Heading,
  caption: l('Build benchmark: time of each run and size of the output', 'Benchmark de build: tempo de cada rodada e tamanho da saída'),
  columns: [l('Tool', 'Ferramenta'), l('Build, each run', 'Build, cada rodada'), l('Output', 'Saída'), l('JavaScript shipped', 'JavaScript enviado')],
  condition: l(
    `Tupik tested: ${tupikTested}. Measured on ${BENCHMARK.date}, Node ${BENCHMARK.node}, ${BENCHMARK.platform}, ${BENCHMARK.runs} runs. Times change with the load of the machine, so read them as an order of magnitude. Sizes are deterministic.`,
    `Tupik testado: ${tupikTested}. Medido em ${BENCHMARK.date}, Node ${BENCHMARK.node}, ${BENCHMARK.platform}, ${BENCHMARK.runs} rodadas. Os tempos mudam com a carga da máquina, então leia como ordem de grandeza. Os tamanhos são determinísticos.`,
  ),
  more: [
    { label: l('Method and full results', 'Método e resultados completos'), href: '/benchmarks/' },
    { label: l('Performance guide', 'Guia de desempenho'), href: '/docs/performance/' },
    { label: l('npm downloads', 'Downloads no npm'), href: '/metrics/' },
  ] satisfies readonly LandingLink[],
} as const;

export const migrationHeading: Heading = {
  eyebrow: l('Migration', 'Migração'),
  title: l('Move one route at a time.', 'Migre uma rota de cada vez.'),
  lead: l(
    'You do not have to rewrite the app to try Tupik. The guide says what maps directly, what needs a recipe and what is not a fit yet.',
    'Não é preciso reescrever o app para testar o Tupik. O guia diz o que tem equivalente direto, o que pede uma receita e o que ainda não serve.',
  ),
};

export const migrationPaths: readonly CatalogItem[] = [
  {
    name: 'Astro',
    badge: same('Tupik Pages'),
    text: l(
      'File routes, content collections and Markdown map directly. The command writes the Pages starter and a `MIGRATION.md` checklist; it does not convert your files.',
      'Rotas por arquivo, content collections e Markdown têm equivalente direto. O comando grava o starter do Pages e um checklist `MIGRATION.md`; ele não converte os seus arquivos.',
    ),
    href: '/docs/migration/',
    code: 'npx create-tupik my-site --from astro',
  },
  {
    name: 'Next.js',
    badge: same('Tupik Pages'),
    text: l(
      'Content sites and server-rendered pages move to `definePage`, one route family at a time. Apps built on React Server Components or a client-side router are not a fit yet.',
      'Sites de conteúdo e páginas renderizadas no servidor vão para o `definePage`, uma família de rotas por vez. Apps feitos sobre React Server Components ou roteador no cliente ainda não servem.',
    ),
    href: '/docs/migration/',
    code: "definePage({ access: 'public', component })",
  },
  {
    name: 'Hono',
    badge: same('@tupik/hono'),
    text: l(
      'Mount a Tupik app inside the Hono app you already run and move one route at a time, keeping every URL.',
      'Monte um app Tupik dentro do app Hono que já está no ar e leve uma rota de cada vez, mantendo toda URL.',
    ),
    href: '/docs/hono/',
    code: 'pnpm add @tupik/hono',
  },
];

export const migrationMore: readonly LandingLink[] = [{ label: l('Read the migration guide', 'Ler o guia de migração'), href: '/docs/migration/' }];

/** Pergunta frequente; a resposta em inglês também vai para o JSON-LD da página. */
export interface Faq {
  readonly id: string;
  readonly question: Localized;
  readonly answer: Localized;
  readonly link?: LandingLink;
}

export const faqHeading: Heading = {
  eyebrow: l('Questions', 'Perguntas'),
  title: l('Before you install.', 'Antes de instalar.'),
};

export const faqs: readonly Faq[] = [
  {
    id: 'what',
    question: l('What is Tupik?', 'O que é o Tupik?'),
    answer: l(
      'Tupik is an open-source family of TypeScript packages for web apps: the Tupik framework for APIs, Tupik Pages for static and server-rendered sites, and Tupik UI for the interface. The name joins Tupã, thunder in Tupi-Guarani, and quick.',
      'O Tupik é uma família open source de pacotes TypeScript para apps web: o Tupik framework para APIs, o Tupik Pages para sites estáticos e renderizados no servidor, e o Tupik UI para a interface. O nome junta Tupã, trovão em Tupi-Guarani, e quick.',
    ),
    link: { label: l('Meet the framework', 'Conhecer o framework'), href: '/framework/' },
  },
  {
    id: 'stable',
    question: l('Is it ready for production?', 'Está pronto para produção?'),
    answer: l(
      'The framework packages are on 1.x and follow semver: no breaking change inside the major, and security fixes land in the latest minor. Tupik Pages and Tupik UI are still on 0.x, where a minor may break and a patch never does.',
      'Os pacotes do framework estão na 1.x e seguem semver: nenhuma quebra dentro da major, e as correções de segurança saem no minor mais recente. O Tupik Pages e o Tupik UI ainda estão na 0.x, em que um minor pode quebrar e um patch nunca quebra.',
    ),
    link: { label: l('Support and stability', 'Suporte e estabilidade'), href: '/docs/support/' },
  },
  {
    id: 'runtimes',
    question: l('Where does it run?', 'Onde ele roda?'),
    answer: l(
      'Node.js 22.12 or newer, Bun and Cloudflare Workers are supported and tested in CI on every push. Deno and Fastly Compute are compatible and checked by a smoke script run by hand. There is also an adapter for uWebSockets.js.',
      'Node.js 22.12 ou mais novo, Bun e Cloudflare Workers são suportados e testados no CI a cada push. Deno e Fastly Compute são compatíveis e conferidos por um script de smoke rodado à mão. Também há um adaptador para o uWebSockets.js.',
    ),
    link: { label: l('See the runtimes', 'Ver os runtimes'), href: '/framework/#runtimes' },
  },
  {
    id: 'all-three',
    question: l('Do I need all three products?', 'Preciso dos três produtos?'),
    answer: l(
      'No. Each package installs on its own. Use only the framework for an API, only Tupik UI as a CSS file in any stack, or Tupik Pages when you want pages on top of the same routes.',
      'Não. Cada pacote instala sozinho. Use só o framework numa API, só o Tupik UI como um arquivo CSS em qualquer stack, ou o Tupik Pages quando quiser páginas em cima das mesmas rotas.',
    ),
    link: { label: l('Browse the packages', 'Ver os pacotes'), href: '/packages/' },
  },
  {
    id: 'validation',
    question: l('Which validation library does it use?', 'Qual biblioteca de validação ele usa?'),
    answer: l(
      'Any library that implements Standard Schema v1. The builders of @tupik/schema ship with the framework, Zod and Valibot work as they are, and there are adapters for Ajv, TypeBox and typia.',
      'Qualquer biblioteca que implemente o Standard Schema v1. Os builders do @tupik/schema vêm com o framework, Zod e Valibot funcionam como estão, e há adaptadores para Ajv, TypeBox e typia.',
    ),
    link: { label: l('Schema and validation', 'Schema e validação'), href: '/docs/schema/' },
  },
  {
    id: 'license',
    question: l('How much does it cost?', 'Quanto custa?'),
    answer: l(
      'Nothing. Every package is MIT licensed, the source is on GitHub and the packages are on npm.',
      'Nada. Todo pacote tem licença MIT, o código está no GitHub e os pacotes estão no npm.',
    ),
    link: { label: l('Source on GitHub', 'Código no GitHub'), href: REPO_URL },
  },
];

export const homeCta = {
  title: l('Start with one. Add the others when you need them.', 'Comece com um. Some os outros quando precisar.'),
  lead: l(
    'A new project comes with the rules, the checks and the files your agent reads.',
    'Um projeto novo já vem com as regras, as checagens e os arquivos que o seu agente lê.',
  ),
  primary: { label: l('Create a project', 'Criar um projeto'), href: '/docs/quickstart/' },
  secondary: { label: l('See it on GitHub', 'Ver no GitHub'), href: REPO_URL },
} as const;
