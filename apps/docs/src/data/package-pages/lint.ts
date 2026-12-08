import { l } from '../i18n';
import type { PackageLanding } from './types';

const usage = `// reported: any signed-in user can read any document by changing the id
.get('/:id', { access: 'authenticated', handler: (ctx) =>
  db.select().from(docs).where(eq(docs.id, ctx.params.id)) })

// fixed: the owner is part of the filter
.get('/:id', { access: 'authenticated', handler: (ctx) =>
  db.select().from(docs).where(and(eq(docs.id, ctx.params.id), eq(docs.ownerId, ctx.principal.id))) })

// in CI
$ npx tupik-lint src --format sarif --output tupik-lint.sarif

// or from code
import { lintFiles } from '@tupik/lint';
const { errorCount, warningCount } = await lintFiles(['src'], { cwd: process.cwd() });`;

export const lint: PackageLanding = {
  slug: 'lint',
  name: '@tupik/lint',
  icon: 'shield-check',
  tagline: l('Static analysis for the API leaks that type checking misses.', 'Análise estática para os vazamentos de API que a checagem de tipos não pega.'),
  title: l('Find the leak ', 'Ache o vazamento '),
  accent: l('before review.', 'antes da revisão.'),
  lead: l(
    'Lookups by id without an owner check, database rows returned as they are, request data in logs and secrets in the code. One CLI for CI with text, JSON and SARIF output.',
    'Consulta por id sem checar o dono, linha do banco devolvida como está, dado da requisição no log e segredo no código. Uma CLI para o CI com saída em texto, JSON e SARIF.',
  ),
  description: l(
    'Static analysis for Tupik handlers on the Oxc parser: BOLA lookups, raw database rows in responses, request data in logs, dynamic key writes and hardcoded secrets. Text, JSON and SARIF output.',
    'Análise estática dos handlers Tupik com o parser Oxc: consulta sem dono (BOLA), linha crua do banco na resposta, dado da requisição no log, escrita com chave dinâmica e segredo no código. Saída em texto, JSON e SARIF.',
  ),
  install: 'npm i -D @tupik/lint',
  docs: { label: l('Read the lint docs', 'Ler a documentação'), href: '/docs/lint/' },
  facts: [
    { value: l('5', '5'), label: l('rules for API data leaks', 'regras para vazamento de dado na API') },
    { value: l('3', '3'), label: l('output formats: text, JSON, SARIF', 'formatos de saída: texto, JSON, SARIF') },
    { value: l('Oxc', 'Oxc'), label: l('parser, written in Rust', 'parser, escrito em Rust') },
    { value: l('3', '3'), label: l('exit codes: clean, error, bad usage', 'códigos de saída: limpo, erro, uso inválido') },
  ],
  benefits: {
    heading: {
      eyebrow: l('Why this tool', 'Por que esta ferramenta'),
      title: l('Rules that know what a handler is', 'Regras que sabem o que é um handler'),
      lead: l('It reads `createModule` routes and their options, then looks for the mistakes that leak data.', 'Ela lê as rotas do `createModule` e as opções delas, depois procura os erros que vazam dado.'),
    },
    items: [
      {
        id: 'bola',
        icon: 'lock',
        wide: true,
        title: l('Lookups without an owner', 'Consulta sem dono'),
        text: l(
          '`tupik/no-unscoped-lookup` flags a query by route param with no owner, tenant or principal in the filter. It knows Drizzle, D1, Prisma, TypeORM, Sequelize, `pg` and `mysql`.',
          '`tupik/no-unscoped-lookup` aponta consulta por parâmetro da rota sem dono, tenant ou principal no filtro. Conhece Drizzle, D1, Prisma, TypeORM, Sequelize, `pg` e `mysql`.',
        ),
      },
      {
        id: 'rows',
        icon: 'database',
        title: l('Raw rows in responses', 'Linha crua na resposta'),
        text: l('`SELECT *` or `select()` returned as is sends every column, including the ones added next month.', '`SELECT *` ou `select()` devolvido como está manda todas as colunas, inclusive as que entram no mês que vem.'),
      },
      {
        id: 'logs',
        icon: 'file-text',
        title: l('Request data in logs', 'Dado da requisição no log'),
        text: l('Body, headers, cookies and values named like `token` or `password` passed to `console`, `logger` or `ctx.log`.', 'Corpo, headers, cookies e valores com nome de `token` ou `password` passados para `console`, `logger` ou `ctx.log`.'),
      },
      {
        id: 'keys',
        icon: 'key',
        title: l('Dynamic key writes', 'Escrita com chave dinâmica'),
        text: l('`obj[key] = value` with a key from the request opens the door to prototype pollution, unless the key is checked first.', '`obj[key] = value` com chave vinda da requisição abre caminho para prototype pollution, a menos que a chave seja conferida antes.'),
      },
      {
        id: 'secrets',
        icon: 'alert-triangle',
        title: l('Secrets in the code', 'Segredo no código'),
        text: l('Known formats like Stripe, GitHub, AWS, Slack and PEM keys, plus random values assigned to names like `apiKey`. This one is an error by default.', 'Formatos conhecidos como chaves de Stripe, GitHub, AWS, Slack e PEM, mais valores aleatórios atribuídos a nomes como `apiKey`. Esta é erro por padrão.'),
      },
      {
        id: 'config',
        icon: 'sliders',
        title: l('One small config', 'Uma configuração pequena'),
        text: l('`tupik-lint.config.json` or the `tupikLint` field of `package.json` sets each rule to `off`, `warn` or `error` and lists ignored paths.', '`tupik-lint.config.json` ou o campo `tupikLint` do `package.json` deixa cada regra em `off`, `warn` ou `error` e lista os caminhos ignorados.'),
      },
      {
        id: 'sarif',
        icon: 'file-text',
        wide: true,
        title: l('Findings in GitHub code scanning', 'Achados no code scanning do GitHub'),
        text: l(
          '`--format sarif` writes a file that `upload-sarif` sends to GitHub, so the findings show up as code scanning alerts in the repository.',
          '`--format sarif` escreve um arquivo que o `upload-sarif` manda para o GitHub, e os achados aparecem como alertas de code scanning no repositório.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('What it reports, and the fix', 'O que ela aponta, e a correção'),
      lead: l('The same rule runs from the CLI or from your own script.', 'A mesma regra roda pela CLI ou pelo seu próprio script.'),
    },
    points: [
      l('`access: { owner }` on the route or the module silences the lookup rule, because the runtime checks it.', '`access: { owner }` na rota ou no módulo cala a regra de consulta, porque o runtime confere o dono.'),
      l('`lintSource`, `lintFiles`, the formatters, `RULES` and `SECRET_PATTERNS` are exported.', '`lintSource`, `lintFiles`, os formatadores, `RULES` e `SECRET_PATTERNS` são exportados.'),
      l('The analysis is per file: treat findings as review prompts, not as a proof.', 'A análise é por arquivo: trate os achados como pontos de revisão, não como prova.'),
    ],
    code: usage,
    label: 'routes.ts',
  },
  cta: {
    title: l('Add one line to your CI', 'Coloque uma linha no seu CI'),
    lead: l('Install it as a dev dependency and run `npx tupik-lint src`.', 'Instale como dependência de desenvolvimento e rode `npx tupik-lint src`.'),
  },
};
