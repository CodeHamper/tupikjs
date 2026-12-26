import { l } from '../i18n';
import type { PackageLanding } from './types';

const usage = `$ pnpm create tupik my-api --template node
$ cd my-api && pnpm install && pnpm run dev

# my-api/src/app.ts, as generated
const hello = createModule()
  .get('/', { access: 'public', handler: () => ({ message: 'Hello from Tupik on Node.js' }) })
  .get('/hello/:name', { access: 'public', handler: (ctx) => ctx.json({ hello: ctx.params.name }) });

const me = createModule('/me').get('/', {
  access: 'authenticated',
  handler: (ctx) => ({ id: ctx.principal.id }),
});

export const app = createApp({
  authenticate: (): User | null => null,
}).register(hello, me);`;

export const createTupik: PackageLanding = {
  slug: 'create-tupik',
  name: 'create-tupik',
  icon: 'terminal',
  tagline: l('Scaffold a Tupik app for Node.js, Bun, Workers, Pages or mobile in one command.', 'Crie um app Tupik para Node.js, Bun, Workers, Pages ou mobile num comando.'),
  title: l('A new Tupik app in ', 'Um app Tupik novo em '),
  accent: l('one command.', 'um comando.'),
  lead: l(
    'Pick a runtime and you get a typed app. Every route declares its access, and the project comes with a contract baseline, audit scripts and the files an AI agent needs to keep it that way.',
    'Escolha o runtime e receba um app tipado, com o access declarado em toda rota. O projeto já traz uma base de contrato, scripts de auditoria e os arquivos que um agente de IA precisa para manter tudo assim.',
  ),
  description: l(
    'create-tupik scaffolds a Tupik app for Node.js, Bun, Cloudflare Workers, a Pages site or a mobile app, plus complete example apps. Writes files only, never runs install.',
    'O create-tupik cria um app Tupik para Node.js, Bun, Cloudflare Workers, um site Pages ou um app mobile, além de apps de exemplo completos. Só escreve arquivos, nunca roda install.',
  ),
  install: 'pnpm create tupik my-api',
  docs: { label: l('Read the quickstart', 'Ler o quickstart'), href: '/docs/quickstart/' },
  facts: [
    { value: l('5', '5'), label: l('templates: node, bun, workers, pages, mobile', 'templates: node, bun, workers, pages, mobile') },
    { value: l('4', '4'), label: l('Pages themes: landing, blog, docs, dashboard', 'temas do Pages: landing, blog, docs, dashboard') },
    { value: l('4', '4'), label: l('complete example apps', 'apps de exemplo completos') },
    { value: l('0', '0'), label: l('runtime dependencies, works offline', 'dependências, funciona offline') },
  ],
  demo: {
    kind: 'templates-preview',
    heading: {
      eyebrow: l('Templates', 'Templates'),
      title: l('Every template, ready to create', 'Todos os templates, prontos para criar'),
      lead: l(
        'The same showcase as /examples/: one card per template with the exact create command. Filter by kind and runtime, or open the marketplace for the deploy guides.',
        'A mesma vitrine de /examples/: um card por template com o comando de criação exato. Filtre por tipo e runtime, ou abra a vitrine completa para ver os guias de deploy.',
      ),
    },
  },
  benefits: {
    heading: {
      eyebrow: l('Why start here', 'Por que começar aqui'),
      title: l('Secure defaults from the first file', 'Padrões seguros desde o primeiro arquivo'),
      lead: l('The generated app already follows the rules the framework checks in CI.', 'O app gerado já segue as regras que o framework confere no CI.'),
    },
    items: [
      {
        id: 'runtimes',
        icon: 'server',
        wide: true,
        title: l('One app, three runtimes', 'Um app, três runtimes'),
        text: l(
          '`src/app.ts` has no runtime code; `src/index.ts` is the entry for Node.js, Bun or Workers. The Workers template also writes `wrangler.jsonc`.',
          'O `src/app.ts` não tem código de runtime; o `src/index.ts` é a entrada para Node.js, Bun ou Workers. O template de Workers também escreve o `wrangler.jsonc`.',
        ),
      },
      {
        id: 'access',
        icon: 'lock',
        title: l('Access on every route', 'Access em toda rota'),
        text: l('The starter routes declare `public` or `authenticated`, and `authenticate` returns `null` until you connect sessions.', 'As rotas iniciais declaram `public` ou `authenticated`, e o `authenticate` devolve `null` até você conectar as sessões.'),
      },
      {
        id: 'checks',
        icon: 'check-circle',
        title: l('Checks ready in package.json', 'Verificações prontas no package.json'),
        text: l('`audit`, `data-map`, `contract` and `check` run the Tupik CLI against `src/app.ts`.', '`audit`, `data-map`, `contract` e `check` rodam a CLI do Tupik sobre o `src/app.ts`.'),
      },
      {
        id: 'agents',
        icon: 'sparkle',
        title: l('Files for AI agents', 'Arquivos para agentes de IA'),
        text: l('`AGENTS.md`, `llms.txt` and the Tupik skill in `.claude/skills/tupik/` come with every project.', '`AGENTS.md`, `llms.txt` e a skill do Tupik em `.claude/skills/tupik/` vêm em todo projeto.'),
      },
      {
        id: 'examples',
        icon: 'book',
        title: l('Complete examples', 'Exemplos completos'),
        text: l('`--example` writes `minimal`, `webhooks`, `realtime` or `mcp-server`, with tests.', '`--example` escreve `minimal`, `webhooks`, `realtime` ou `mcp-server`, com testes.'),
      },
      {
        id: 'pages',
        icon: 'layout',
        title: l('A site, not only an API', 'Um site, não só uma API'),
        text: l('`--template pages` creates a Preact SSR and islands site on Tupik UI, with a landing, blog, docs or dashboard theme.', '`--template pages` cria um site Preact com SSR e ilhas sobre o Tupik UI, com um dos temas landing, blog, docs ou dashboard.'),
      },
      {
        id: 'mobile',
        icon: 'smartphone',
        title: l('A mobile app', 'Um app de celular'),
        text: l('`--template mobile` creates an Expo app with a Tupik API and a workflow that builds in your own GitHub Actions.', '`--template mobile` cria um app Expo com uma API Tupik e um workflow que compila no seu próprio GitHub Actions.'),
      },
      {
        id: 'offline',
        icon: 'download',
        wide: true,
        title: l('Writes files, nothing else', 'Escreve arquivos e mais nada'),
        text: l(
          'The CLI never runs install, so it works offline and leaves the package manager to you. It refuses a non-empty folder unless you pass `--force`.',
          'A CLI nunca roda install, então funciona offline e deixa o gerenciador de pacotes com você. Ela recusa uma pasta que já tenha arquivos, a menos que você passe `--force`.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('From empty folder to first request', 'Da pasta vazia à primeira requisição'),
      lead: l('Missing answers are asked interactively; flags skip the questions.', 'O que faltar é perguntado no terminal; as flags pulam as perguntas.'),
    },
    points: [
      l('`npm create tupik@latest`, `pnpm create tupik` and `npx create-tupik` run the same CLI.', '`npm create tupik@latest`, `pnpm create tupik` e `npx create-tupik` executam a mesma CLI.'),
      l('`--theme` implies `--template pages`; `--example` implies the Node.js runtime.', '`--theme` implica `--template pages`; `--example` implica o runtime Node.js.'),
      l(
        'The next steps print the commands of the package manager that started the CLI (`pnpm create tupik` prints pnpm commands); npm when it cannot tell. The bun template keeps its bun commands.',
        'Os próximos passos mostram os comandos do gerenciador de pacotes que iniciou a CLI (`pnpm create tupik` mostra comandos do pnpm); npm quando não dá para saber. O template bun mantém os comandos do bun.',
      ),
      l('Requires Node.js 22.12 or later.', 'Exige Node.js 22.12 ou mais novo.'),
    ],
    code: usage,
    label: 'terminal',
  },
  cta: {
    title: l('Start your next API on secure defaults', 'Comece a próxima API com padrões seguros'),
    lead: l('Run the command, pick a runtime, open `src/app.ts`.', 'Rode o comando, escolha o runtime, abra o `src/app.ts`.'),
  },
};
