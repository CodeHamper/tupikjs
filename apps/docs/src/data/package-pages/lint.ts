import { l } from '../i18n';
import type { PackageLanding } from './types';

const usage = `// reported: any signed-in user can read any document by changing the id
.get('/:id', { access: 'authenticated', handler: (ctx) =>
  db.select().from(docs).where(eq(docs.id, ctx.params.id)) })

// fixed: the owner is part of the filter
.get('/:id', { access: 'authenticated', handler: (ctx) =>
  db.select().from(docs).where(and(eq(docs.id, ctx.params.id), eq(docs.ownerId, ctx.principal.id))) })

// reported: the client writes the SQL and picks the host
db.prepare(\`SELECT id FROM docs WHERE id = '\${ctx.params.id}'\`).first();
await fetch(ctx.body.webhook);

// in CI
$ npx tupik-lint src --preset strict --format sarif --output tupik-lint.sarif

// or from code
import { lintFiles } from '@tupik/lint';
const { errorCount, warningCount } = await lintFiles(['src'], { cwd: process.cwd() });`;

export const lint: PackageLanding = {
  slug: 'lint',
  name: '@tupik/lint',
  icon: 'shield-check',
  tagline: l('Static security analysis for what type checking misses.', 'Análise estática de segurança para o que a checagem de tipos não pega.'),
  title: l('Find the leak ', 'Ache o vazamento '),
  accent: l('before review.', 'antes da revisão.'),
  lead: l(
    'Injection, requests steered by the client, lookups by id without an owner check, data leaking through responses and logs, weak cookies, CORS and cryptography, and secrets in the code. One CLI for CI with text, JSON and SARIF output.',
    'Injeção, requisição guiada pelo cliente, consulta por id sem checar o dono, dado vazando por resposta e log, cookie, CORS e criptografia fracos, e segredo no código. Uma CLI para o CI com saída em texto, JSON e SARIF.',
  ),
  description: l(
    'Static security analysis for Tupik apps on the Oxc parser: SQL, shell and HTML injection, SSRF, path traversal, open redirects, BOLA lookups, mass assignment, leaky responses, weak cookies, CORS and cryptography, hardcoded secrets. Text, JSON and SARIF output.',
    'Análise estática de segurança de apps Tupik com o parser Oxc: injeção de SQL, shell e HTML, SSRF, path traversal, redirecionamento aberto, consulta sem dono (BOLA), mass assignment, resposta que vaza dado, cookie, CORS e criptografia fracos, segredo no código. Saída em texto, JSON e SARIF.',
  ),
  install: 'npm i -D @tupik/lint',
  docs: { label: l('Read the lint docs', 'Ler a documentação'), href: '/docs/lint/' },
  facts: [
    { value: l('21', '21'), label: l('security rules, plus 3 conventions', 'regras de segurança, mais 3 convenções') },
    { value: l('3', '3'), label: l('output formats: text, JSON, SARIF', 'formatos de saída: texto, JSON, SARIF') },
    { value: l('Oxc', 'Oxc'), label: l('parser, written in Rust', 'parser, escrito em Rust') },
    { value: l('3', '3'), label: l('presets: recommended, security, strict', 'presets: recommended, security, strict') },
  ],
  benefits: {
    heading: {
      eyebrow: l('Why this tool', 'Por que esta ferramenta'),
      title: l('Rules that know what a handler is', 'Regras que sabem o que é um handler'),
      lead: l('It reads `createModule` routes and their options, follows request data through the handler, and reports where it reaches a query, a shell, a page, a file or another server.', 'Ela lê as rotas do `createModule` e as opções delas, segue o dado da requisição pelo handler, e aponta onde ele chega numa consulta, num shell, numa página, num arquivo ou em outro servidor.'),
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
        id: 'injection',
        icon: 'alert-triangle',
        wide: true,
        title: l('Injection', 'Injeção'),
        text: l(
          'SQL text built with a template instead of bound parameters, `exec` with a dynamic string, `eval`, and request data written into `ctx.html` without `escapeHtml`. These four are errors by default.',
          'Texto SQL montado com template em vez de parâmetro vinculado, `exec` com string dinâmica, `eval`, e dado da requisição escrito no `ctx.html` sem `escapeHtml`. Essas quatro são erro por padrão.',
        ),
      },
      {
        id: 'steered',
        icon: 'globe',
        title: l('Requests the client steers', 'Requisição guiada pelo cliente'),
        text: l('A `fetch` whose host comes from the request, a file path built from a param, and a redirect to wherever `?next=` says.', 'Um `fetch` cujo host vem da requisição, um caminho de arquivo montado com um param, e um redirect para onde o `?next=` mandar.'),
      },
      {
        id: 'mass',
        icon: 'lock',
        title: l('Whole body into the database', 'Corpo inteiro no banco'),
        text: l('`values(ctx.body)` in a route without `schema.body` lets the client set any column, such as `role` or `ownerId`.', '`values(ctx.body)` em rota sem `schema.body` deixa o cliente definir qualquer coluna, como `role` ou `ownerId`.'),
      },
      {
        id: 'policy',
        icon: 'shield-check',
        title: l('Cookies, CORS and crypto', 'Cookie, CORS e criptografia'),
        text: l('Secure cookie defaults turned off, origins matched with `includes`, MD5, a fixed IV, `Math.random()` for a token, and a signature compared with `===`.', 'Padrões seguros de cookie desligados, origem conferida com `includes`, MD5, IV fixo, `Math.random()` para token, e assinatura comparada com `===`.'),
      },
      {
        id: 'rows',
        icon: 'database',
        title: l('Responses that say too much', 'Resposta que fala demais'),
        text: l('`SELECT *` or `select()` returned as is sends every column, including the ones added next month. So does a stack trace, or `process.env` in the answer.', '`SELECT *` ou `select()` devolvido como está manda todas as colunas, inclusive as que entram no mês que vem. O mesmo vale para stack trace ou `process.env` na resposta.'),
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
        text: l('`tupik-lint.config.json` or the `tupikLint` field of `package.json` picks a preset, sets each rule to `off`, `warn` or `error` and lists ignored paths. A comment silences one finding, with the reason next to it.', '`tupik-lint.config.json` ou o campo `tupikLint` do `package.json` escolhe um preset, deixa cada regra em `off`, `warn` ou `error` e lista os caminhos ignorados. Um comentário cala um achado, com o motivo ao lado.'),
      },
      {
        id: 'sarif',
        icon: 'file-text',
        wide: true,
        title: l('Findings in GitHub code scanning', 'Achados no code scanning do GitHub'),
        text: l(
          '`--format sarif` writes a file that `upload-sarif` sends to GitHub, so the findings show up as code scanning alerts in the repository. Each rule is tagged with its weakness id, so the alerts group by class.',
          '`--format sarif` escreve um arquivo que o `upload-sarif` manda para o GitHub, e os achados aparecem como alertas de code scanning no repositório. Cada regra leva a tag do id da fraqueza, e os alertas se agrupam por classe.',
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
      l('A check before the use clears a value: `if (!ALLOWED.has(host)) return`, `escapeHtml(value)`, `basename(name)`.', 'Uma checagem antes do uso libera o valor: `if (!ALLOWED.has(host)) return`, `escapeHtml(value)`, `basename(name)`.'),
      l('`lintSource`, `lintFiles`, the formatters, `RULES`, `PRESETS` and `SECRET_PATTERNS` are exported.', '`lintSource`, `lintFiles`, os formatadores, `RULES`, `PRESETS` e `SECRET_PATTERNS` são exportados.'),
      l('The analysis is per file: treat findings as review prompts, not as a proof.', 'A análise é por arquivo: trate os achados como pontos de revisão, não como prova.'),
    ],
    code: usage,
    label: 'routes.ts',
  },
  cta: {
    title: l('Add one line to your CI', 'Coloque uma linha no seu CI'),
    lead: l('Install it as a dev dependency and run `npx tupik-lint src --preset strict`.', 'Instale como dependência de desenvolvimento e rode `npx tupik-lint src --preset strict`.'),
  },
};
