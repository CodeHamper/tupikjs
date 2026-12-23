import { l } from '../i18n';
import type { PackageLanding } from './types';

const usage = `import { createApp, createModule } from '@tupik/core';
import { diffContracts, generateOpenApiDocument, hasBreakingChanges, snapshotContract } from '@tupik/openapi';

const v1 = createApp().register(
  createModule('/users').get('/:id', { access: 'public', handler: (ctx) => ({ id: ctx.params.id }) }),
);
const v2 = createApp().register(
  createModule('/users').post('/', { access: 'public', handler: () => ({ created: true }) }),
);

const doc = generateOpenApiDocument(v1, { info: { title: 'Users', version: '1.0.0' } });
console.log(doc.openapi, Object.keys(doc.paths)); // 3.1.0 [ '/users/{id}' ]

const changes = diffContracts(snapshotContract(v1), snapshotContract(v2));
console.log(hasBreakingChanges(changes)); // true: GET /users/:id was removed

// in CI, with the app exported as default or app
// npx tupik audit ./dist/app.js --format sarif --out audit.sarif --fail-on error
// npx tupik contract check ./dist/app.js --baseline contract.json --fail-on-breaking --fail-on-weakening`;

export const openapi: PackageLanding = {
  slug: 'openapi',
  name: '@tupik/openapi',
  icon: 'file-text',
  tagline: l('OpenAPI 3.1 from your routes, plus a CLI for audit, data map and contract checks.', 'OpenAPI 3.1 a partir das rotas, mais uma CLI de auditoria, mapa de dados e contrato.'),
  title: l('The spec, the audit and the contract, ', 'A spec, a auditoria e o contrato, '),
  accent: l('from the same routes.', 'das mesmas rotas.'),
  lead: l(
    'The routes already declare access, data classes and errors. This package turns that metadata into an OpenAPI 3.1 document, a security audit, a personal data map and a contract diff that fails CI on breaking changes.',
    'As rotas já declaram acesso, classes de dado e erros. Este pacote transforma esses metadados num documento OpenAPI 3.1, numa auditoria de segurança, num mapa de dados pessoais e numa comparação de contratos que derruba o CI quando há mudança que quebra.',
  ),
  description: l(
    'OpenAPI 3.1 generated from Tupik route metadata, and the tupik CLI: security audit in text, JSON or SARIF, LGPD/GDPR data map and breaking-change check.',
    'OpenAPI 3.1 gerado dos metadados das rotas Tupik, e a CLI tupik: auditoria de segurança em texto, JSON ou SARIF, mapa de dados LGPD/GDPR e checagem de mudança que quebra.',
  ),
  install: 'npm i @tupik/openapi',
  docs: { label: l('Read the OpenAPI docs', 'Ler a documentação'), href: '/docs/openapi/' },
  facts: [
    { value: l('3.1', '3.1'), label: l('OpenAPI version generated', 'versão do OpenAPI gerada') },
    { value: l('12', '12'), label: l('audit rules, from public PII to breaking changes', 'regras de auditoria, de PII pública a mudanças que quebram') },
    { value: l('3', '3'), label: l('report formats: text, JSON, SARIF', 'formatos de relatório: texto, JSON, SARIF') },
    { value: l('2', '2'), label: l('CLI bins: tupik and tupik-contract', 'binários de CLI: tupik e tupik-contract') },
  ],
  benefits: {
    heading: {
      eyebrow: l('Why this package', 'Por que este pacote'),
      title: l('Documentation that cannot drift', 'Documentação que não fica desatualizada'),
      lead: l('Everything is read from the registered routes, so the document changes when the code does.', 'Tudo é lido das rotas registradas, então o documento muda quando o código muda.'),
    },
    items: [
      {
        id: 'spec',
        icon: 'book',
        wide: true,
        title: l('OpenAPI 3.1 from metadata', 'OpenAPI 3.1 a partir dos metadados'),
        text: l(
          '`generateOpenApiDocument(app)` writes paths, `security` per route, `x-access`, `x-data-class` on classified fields and `application/problem+json` responses for declared errors.',
          '`generateOpenApiDocument(app)` gera os paths, o `security` de cada rota, `x-access`, `x-data-class` nos campos classificados e respostas `application/problem+json` para os erros declarados.',
        ),
      },
      {
        id: 'audit',
        icon: 'shield',
        title: l('Security audit', 'Auditoria de segurança'),
        text: l('`tupik audit` flags public routes with `pii` or `health`, personal data in the query string, public writes, unthrottled writes and `:id` routes without an owner rule. `tupik scan` runs it with `tupik-lint` and the data map in one gate.', 'O `tupik audit` aponta rotas públicas com campos `pii` ou `health`, dados pessoais na query string, escritas públicas, escritas sem limite de taxa e rotas `:id` sem regra de dono. O `tupik scan` executa a auditoria, o `tupik-lint` e o mapa de dados numa única verificação.'),
      },
      {
        id: 'sarif',
        icon: 'terminal',
        title: l('Built for CI', 'Feito para o CI'),
        text: l('SARIF output for code scanning, `--fail-on error|warning|note|none` and exit codes 0, 1, 2 and 3.', 'Saída SARIF para code scanning, `--fail-on error|warning|note|none` e códigos de saída 0, 1, 2 e 3.'),
      },
      {
        id: 'contract',
        icon: 'repeat',
        title: l('Breaking changes caught', 'Mudança que quebra, detectada'),
        text: l('`snapshotContract` records routes, statuses, access and data classes. `diffContracts` finds what breaks clients. `detectWeakenings` finds an access rule or a data class that got weaker.', '`snapshotContract` registra rotas, status, acesso e classes de dado. `diffContracts` encontra o que quebra os clientes. `detectWeakenings` encontra regra de acesso ou classe de dado que ficou mais fraca.'),
      },
      {
        id: 'data-map',
        icon: 'map',
        title: l('Personal data map', 'Mapa de dados pessoais'),
        text: l('`tupik data-map` lists per route the classified fields it receives and returns, with purpose and legal basis from a config.', 'O `tupik data-map` lista, rota a rota, os campos classificados que ela recebe e devolve, com a finalidade e a base legal vindas de uma config.'),
      },
      {
        id: 'accept',
        icon: 'check-circle',
        title: l('Accept a finding on purpose', 'Aceite um achado de propósito'),
        text: l('`acceptAudit(rule, reason)` keeps the finding as a note. The reason is mandatory and shows in every format. For pii and health, pass `{ classes, fields }` to limit the acceptance to that data: a field added later reopens the finding.', '`acceptAudit(rule, reason)` mantém o achado como nota. O motivo é obrigatório e aparece em todo formato. Para pii e health, passe `{ classes, fields }` para limitar o aceite a esses dados: um campo adicionado depois reabre o achado.'),
      },
      {
        id: 'subject',
        icon: 'user-check',
        wide: true,
        title: l('Data subject requests', 'Pedidos do titular'),
        text: l(
          '`defineSubjectRequests({ export, erase })` adds `GET /privacy/export` and `DELETE /privacy/data`, always behind a principal, and the data map lists them.',
          '`defineSubjectRequests({ export, erase })` cria `GET /privacy/export` e `DELETE /privacy/data`, sempre com usuário autenticado, e o mapa de dados lista as duas.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('Generate, snapshot, compare', 'Gere, registre, compare'),
      lead: l('The same functions back the CLI, so a script and the pipeline agree.', 'As mesmas funções estão por trás da CLI, então um script e o pipeline concordam.'),
    },
    points: [
      l('Pass `schemaConverter` (for example `z.toJSONSchema`) to put your schemas in the document.', 'Passe um `schemaConverter` (por exemplo `z.toJSONSchema`) para levar os seus schemas ao documento.'),
      l('`@tupik/openapi/cli` exposes `runTupikCli` and `runContractCli` for your own tooling.', '`@tupik/openapi/cli` expõe `runTupikCli` e `runContractCli` para as suas ferramentas.'),
      l('`tupik fuzz` and `tupik lint` hand off to `@tupik/testing` and `@tupik/lint`.', '`tupik fuzz` e `tupik lint` repassam para o `@tupik/testing` e o `@tupik/lint`.'),
    ],
    code: usage,
    label: 'contract.ts',
  },
  comparison: {
    heading: {
      eyebrow: l('Compared', 'Comparado'),
      title: l('How the usual options compare', 'Como as opções comuns se comparam'),
    },
    columns: ['@tupik/openapi', 'Hand-written spec', 'Annotation-based generator'],
    rows: [
      { feature: l('Matches the code on every build', 'Bate com o código a cada build'), cells: [true, false, true] },
      { feature: l('No extra decorators or comments', 'Sem decorators ou comentários extras'), cells: [true, true, false] },
      { feature: l('Access and data classes in the spec', 'Acesso e classes de dado na spec'), cells: [true, l('by hand', 'à mão'), false] },
      { feature: l('Security audit and data map', 'Auditoria de segurança e mapa de dados'), cells: [true, false, false] },
    ],
  },
  cta: {
    title: l('Let the routes write the spec', 'Deixe as rotas gerarem a spec'),
    lead: l('Install it, generate the document and add the audit to your CI.', 'Instale, gere o documento e coloque a auditoria no seu CI.'),
  },
};
