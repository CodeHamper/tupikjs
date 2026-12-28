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
    'Tupik is an open-source toolkit for web apps in TypeScript. It gives you typed APIs with the access rules declared in each route, static and server-rendered sites, and a CSS design system. The core has zero dependencies, and the same app runs on Node.js, Bun, Deno, Cloudflare Workers and Fastly.',
    'Tupik é um conjunto open source para apps web em TypeScript. Ele oferece APIs tipadas, com as regras de acesso declaradas em cada rota, sites estáticos e renderizados no servidor, e um sistema de design em CSS. O core não tem dependências, e o mesmo app roda em Node.js, Bun, Deno, Cloudflare Workers e Fastly.',
  ),
  note: l(
    'For teams that ship APIs and sites in TypeScript and want the compiler and CI to check the rules, whether people or AI agents write the code.',
    'Para equipes que publicam APIs e sites em TypeScript e querem que o compilador e o CI conferem as regras, seja o código escrito por pessoas ou por agentes de IA.',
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
    title: l('Secure by default, checked at compile time', 'Seguro por padrão, conferido na compilação'),
    text: l(
      'Every route declares who may call it. A route without `access` does not compile. An owner rule answers 404 for a record that belongs to someone else. Undeclared fields and fields marked `secret` are removed from the data a handler returns, and `pii` and `health` fields are masked in traces and flagged by the audit.',
      'Toda rota declara quem pode chamá-la. Uma rota sem `access` não compila. A regra de dono responde 404 para o registro de outra pessoa. Campos não declarados e os marcados como `secret` saem dos dados que o handler devolve, e os campos `pii` e `health` são mascarados nos traces e apontados pela auditoria.',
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
      'One schema validates the input, shapes the response, types the RPC client and generates the OpenAPI 3.1 document. Any Standard Schema v1 library works, including Zod and Valibot.',
      'Um schema valida a entrada, dá forma à resposta, tipa o cliente RPC e gera o documento OpenAPI 3.1. Qualquer biblioteca Standard Schema v1 funciona, incluindo Zod e Valibot.',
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
      '`@tupik/core` has no runtime dependencies, no decorators and no reflection. It is native ESM and stays under a size limit in CI. Install only the packages you use.',
      'O `@tupik/core` não tem dependências de runtime, decorators nem reflexão. É ESM nativo e fica abaixo de um limite de tamanho no CI. Instale só os pacotes que usar.',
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
    title: l('Benchmarks you can rerun', 'Benchmarks que você pode rodar de novo'),
    text: l(
      'The Radix Tree router has a latency limit in CI. Each benchmark comes with its command, the machine and the date. Run them and compare.',
      'O roteador Radix Tree tem um limite de latência no CI. Cada benchmark vem com o comando, a máquina e a data. Rode e compare.',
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
      'New projects include an AGENTS.md. Every guide is published as Markdown and in llms.txt. `@tupik/mcp` turns the routes you choose into MCP tools, under the same access rules and with no personal data by default. The rules still hold when an agent writes the handler.',
      'Projetos novos incluem um AGENTS.md. Todo guia é publicado em Markdown e no llms.txt. O `@tupik/mcp` transforma as rotas que você escolher em ferramentas MCP, com as mesmas regras de acesso e sem dados pessoais por padrão. As regras continuam valendo quando um agente escreve o handler.',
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
      'There are no decorators and no reflection. A route is a plain object that the compiler can check.',
      'Não há decorators nem reflexão. Uma rota é um objeto simples, que o compilador pode conferir.',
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
    l('Errors arrive as typed codes in RFC 9457 `problem+json`, so you do not parse strings.', 'Os erros chegam como códigos tipados em `problem+json` (RFC 9457), sem texto para interpretar.'),
    l('The same routes generate the OpenAPI 3.1 document, and CI fails on a breaking change.', 'As mesmas rotas geram o documento OpenAPI 3.1, e o CI falha quando uma mudança quebra o contrato.'),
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
    `${PACKAGE_COUNT} pacotes numa linha de versões. Adicione o cliente, a documentação, os middlewares e os testes quando o app precisar.`,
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
    'You need Node.js 22.12 or newer and TypeScript. The generator only writes files. You run the install yourself.',
    'Você precisa de Node.js 22.12 ou mais novo, e de TypeScript. O gerador só escreve arquivos. Quem roda o install é você.',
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
      'The dev server starts with one public route and one behind login.',
      'O servidor de desenvolvimento sobe com uma rota pública e outra protegida por login.',
    ),
    code: 'cd my-api && pnpm install && pnpm dev',
    label: 'terminal',
  },
  {
    id: 'route',
    name: l('Declare your route', 'Declare a sua rota'),
    body: l(
      '`access` is required, and it sets the type of `ctx.principal`.',
      '`access` é obrigatório, e é ele que define o tipo de `ctx.principal`.',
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
    'You do not need to rewrite the app to try Tupik. The guide covers what maps directly, what needs a recipe, and what is not a fit yet.',
    'Você não precisa reescrever o app para testar o Tupik. O guia mostra o que tem equivalente direto, o que pede uma receita e o que ainda não serve.',
  ),
};

export const migrationPaths: readonly CatalogItem[] = [
  {
    name: 'Astro',
    badge: same('Tupik Pages'),
    text: l(
      'File routes, content collections and Markdown map directly. The command writes the Pages starter and a `MIGRATION.md` checklist; it does not convert your files.',
      'Rotas por arquivo, content collections e Markdown têm equivalente direto. O comando gera o starter do Pages e um checklist em `MIGRATION.md`. Ele não converte os seus arquivos.',
    ),
    href: '/docs/migration/',
    code: 'npx create-tupik my-site --from astro',
  },
  {
    name: 'Next.js',
    badge: same('Tupik Pages'),
    text: l(
      'Content sites and server-rendered pages move to `definePage`, one route family at a time. Apps built on React Server Components, or on a client-side router with loaders and nested layouts, are not a fit yet.',
      'Sites de conteúdo e páginas renderizadas no servidor migram para o `definePage`, uma família de rotas por vez. Apps construídos com React Server Components, ou com um roteador no cliente com loaders e layouts aninhados, ainda não se encaixam.',
    ),
    href: '/docs/migration/',
    code: 'npx create-tupik my-site --from next',
  },
  {
    name: 'Hugo and Jekyll',
    badge: same('Tupik Pages'),
    text: l(
      'The Markdown moves with small edits. Go templates and Liquid are rewritten as components, following the checklist the command writes. For Jekyll, use `--from jekyll`.',
      'O Markdown migra com pequenos ajustes. Go templates e Liquid são reescritos como componentes, seguindo o checklist que o comando gera. Para o Jekyll, use `--from jekyll`.',
    ),
    href: '/docs/migration/',
    code: 'npx create-tupik my-site --from hugo',
  },
  {
    name: 'Hono',
    badge: same('@tupik/hono'),
    text: l(
      'Mount a Tupik app inside the Hono app you already run, and move one route at a time. Every URL stays the same.',
      'Monte um app Tupik dentro do app Hono que já está no ar e migre uma rota por vez. Todas as URLs continuam iguais.',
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
      'Tupik is an open-source family of TypeScript packages for web apps. It includes the Tupik framework for APIs, Tupik Pages for static and server-rendered sites, and Tupik UI for the interface. The name joins Tupã, thunder in Tupi-Guarani, and quick.',
      'O Tupik é uma família open source de pacotes TypeScript para apps web. Ela inclui o Tupik framework para APIs, o Tupik Pages para sites estáticos e renderizados no servidor, e o Tupik UI para a interface. O nome junta Tupã, trovão em Tupi-Guarani, e quick.',
    ),
    link: { label: l('Meet the framework', 'Conhecer o framework'), href: '/framework/' },
  },
  {
    id: 'stable',
    question: l('Is it ready for production?', 'Está pronto para produção?'),
    answer: l(
      'The framework packages are on 1.x and follow semver. There are no breaking changes within a major, and security fixes go into the latest minor. Tupik Pages and Tupik UI are still on 0.x, where a minor may break and a patch never does.',
      'Os pacotes do framework estão na 1.x e seguem o semver. Não há quebras dentro de uma major, e as correções de segurança entram no minor mais recente. O Tupik Pages e o Tupik UI ainda estão na 0.x: nesse caso, um minor pode quebrar, mas um patch nunca quebra.',
    ),
    link: { label: l('Support and stability', 'Suporte e estabilidade'), href: '/docs/support/' },
  },
  {
    id: 'runtimes',
    question: l('Where does it run?', 'Onde ele roda?'),
    answer: l(
      'Node.js 22.12 or newer, Bun and Cloudflare Workers are supported and tested in CI on every push. Deno and Fastly Compute are compatible, but their smoke scripts are run by hand, outside CI. There is also an adapter for uWebSockets.js.',
      'Node.js 22.12 ou mais novo, Bun e Cloudflare Workers têm suporte e são testados no CI a cada push. Deno e Fastly Compute são compatíveis, mas os scripts de smoke deles são rodados à mão, fora do CI. Também há um adaptador para o uWebSockets.js.',
    ),
    link: { label: l('See the runtimes', 'Ver os runtimes'), href: '/framework/#runtimes' },
  },
  {
    id: 'all-three',
    question: l('Do I need all three products?', 'Preciso dos três produtos?'),
    answer: l(
      'No. Each package installs on its own. Use only the framework for an API, only Tupik UI as a CSS file in any stack, or Tupik Pages when you want pages on top of the same routes.',
      'Não. Cada pacote instala sozinho. Use só o framework numa API, só o Tupik UI como arquivo CSS em qualquer stack, ou o Tupik Pages quando quiser páginas sobre as mesmas rotas.',
    ),
    link: { label: l('Browse the packages', 'Ver os pacotes'), href: '/packages/' },
  },
  {
    id: 'validation',
    question: l('Which validation library does it use?', 'Qual biblioteca de validação ele usa?'),
    answer: l(
      'Any library that implements Standard Schema v1 works. The builders in @tupik/schema ship with the framework. Zod and Valibot work as they are, and there are adapters for Ajv, TypeBox and typia.',
      'Funciona qualquer biblioteca que implemente o Standard Schema v1. Os builders do @tupik/schema vêm com o framework. Zod e Valibot funcionam sem mudanças, e há adaptadores para Ajv, TypeBox e typia.',
    ),
    link: { label: l('Schema and validation', 'Schema e validação'), href: '/docs/schema/' },
  },
  {
    id: 'license',
    question: l('How much does it cost?', 'Quanto custa?'),
    answer: l(
      'Nothing. Every package is MIT licensed. The source is on GitHub, and the packages are on npm.',
      'Nada. Todo pacote tem licença MIT. O código está no GitHub, e os pacotes, no npm.',
    ),
    link: { label: l('Source on GitHub', 'Código no GitHub'), href: REPO_URL },
  },
];

export const homeCta = {
  title: l('Start with one. Add the others when you need them.', 'Comece com um. Adicione os outros quando precisar.'),
  lead: l(
    'A new project comes with the rules, the checks and the files your agent reads.',
    'Um projeto novo já vem com as regras, as checagens e os arquivos que o seu agente lê.',
  ),
  primary: { label: l('Create a project', 'Criar um projeto'), href: '/docs/quickstart/' },
  secondary: { label: l('See it on GitHub', 'Ver no GitHub'), href: REPO_URL },
} as const;
