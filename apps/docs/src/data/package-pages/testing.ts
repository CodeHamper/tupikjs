import { l } from '../i18n';
import type { PackageLanding } from './types';

const usage = `import { describe, expect, it } from 'vitest';
import { createTestApp, fuzz, generateAccessTests } from '@tupik/testing';
import { app } from '../src/app.js';

const principals = {
  owner: { headers: { authorization: 'Bearer ana' } },
  other: { headers: { authorization: 'Bearer bia' } },
};
const fixtures = { 'GET /notes/:id': { params: { id: 'note-of-ana' } } };

describe('notes', () => {
  it('creates a note', async () => {
    const t = createTestApp(app);
    const res = await t.post('/notes', { title: 'write docs' }, { headers: principals.owner.headers });
    expect(res.status).toBe(201);
  });

  // 401 without a principal, owner served, other principal refused
  for (const c of generateAccessTests(app, { principals, fixtures })) (c.skip ? it.skip : it)(c.name, c.run);

  it('survives hostile input', async () => {
    const report = await fuzz(app, { principals, fixtures, foreignIds: ['note-of-bia'], seed: 1 });
    expect(report.failures).toEqual([]);
  });
});`;

export const testing: PackageLanding = {
  slug: 'testing',
  name: '@tupik/testing',
  icon: 'check-circle',
  tagline: l('In-process tests, generated authorization checks and a seeded fuzzer.', 'Testes no próprio processo, checagens de autorização geradas e um fuzzer com semente.'),
  title: l('Test who can see what, ', 'Teste quem vê o quê, '),
  accent: l('on every route.', 'em todas as rotas.'),
  lead: l(
    'Send requests through `app.fetch` without opening a socket, check responses against the route contract, and let the kit write the authorization tests and throw hostile input at every route.',
    'Envie requisições pelo `app.fetch` sem abrir socket, confira as respostas com o contrato da rota e deixe o kit escrever os testes de autorização e enviar entradas hostis a todas as rotas.',
  ),
  description: l(
    'In-process TestKit for Tupik apps: app.inject() without sockets, contract assertions, generated authorization tests and a seeded security fuzzer (tupik-fuzz).',
    'TestKit no próprio processo para apps Tupik: requisições sem socket, asserções de contrato, testes de autorização gerados e um fuzzer de segurança com semente (tupik-fuzz).',
  ),
  install: 'npm i -D @tupik/testing',
  docs: { label: l('Read the testing docs', 'Ler a documentação'), href: '/docs/security-testing/' },
  facts: [
    { value: l('0', '0'), label: l('sockets opened: requests go straight to app.fetch', 'sockets abertos: as requisições vão direto ao app.fetch') },
    { value: l('5', '5'), label: l('failure kinds the fuzzer reports', 'tipos de falha que o fuzzer aponta') },
    { value: l('30', '30'), label: l('sampled variations per route by default', 'variações sorteadas por rota, por padrão') },
    { value: l('1', '1'), label: l('seed to replay the exact same run', 'semente para repetir a mesma rodada') },
  ],
  benefits: {
    heading: {
      eyebrow: l('Why this kit', 'Por que este kit'),
      title: l('Security tests you do not have to write', 'Testes de segurança que você não precisa escrever'),
      lead: l('The routes already declare access and schemas. The kit reads them and tests them.', 'As rotas já declaram acesso e schemas. O kit lê e testa.'),
    },
    items: [
      {
        id: 'access',
        icon: 'users',
        wide: true,
        title: l('Authorization tests generated from your routes', 'Testes de autorização gerados das rotas'),
        text: l(
          '`generateAccessTests` writes the cases for you: no principal gets 401, and on `owner` routes the owner is served while another principal gets 403 or 404.',
          'O `generateAccessTests` gera os casos para você: sem principal, a resposta é 401, e nas rotas `owner` o dono é atendido enquanto outro principal recebe 403 ou 404.',
        ),
      },
      {
        id: 'fuzz',
        icon: 'alert-triangle',
        title: l('A fuzzer that looks for leaks', 'Um fuzzer que procura vazamento'),
        text: l(
          '`fuzz` reports 5xx answers, `secret` fields in responses, `health` fields sent to non-owners, cross access to `foreignIds` and prototype pollution.',
          'O `fuzz` aponta respostas 5xx, campos `secret` na resposta, campos `health` para quem não é dono, acesso cruzado a `foreignIds` e prototype pollution.',
        ),
      },
      {
        id: 'seed',
        icon: 'repeat',
        title: l('Same seed, same inputs', 'Mesma semente, mesmas entradas'),
        text: l('Inputs come from each route JSON Schema and a seed. A failure in CI replays on your machine.', 'As entradas vêm do JSON Schema de cada rota e de uma semente. Uma falha do CI pode ser reproduzida na sua máquina.'),
      },
      {
        id: 'inject',
        icon: 'zap',
        title: l('No server to start', 'Nenhum servidor para subir'),
        text: l('`createTestApp(app)` gives `get`, `post`, `put`, `patch`, `delete` and `head` over `app.fetch`, with no port and no `node:*`.', '`createTestApp(app)` traz `get`, `post`, `put`, `patch`, `delete` e `head` sobre o `app.fetch`, sem porta e sem `node:*`.'),
      },
      {
        id: 'contract',
        icon: 'file-text',
        title: l('Contract assertions', 'Asserções de contrato'),
        text: l('`expectContract` sends a request and validates the body against `schema.response` for the status it got.', 'O `expectContract` envia a requisição e valida o corpo contra o `schema.response` do status recebido.'),
      },
      {
        id: 'problems',
        icon: 'info',
        title: l('RFC 9457 problems', 'Problemas RFC 9457'),
        text: l('`expectProblem` checks an `application/problem+json` answer by status and type.', 'O `expectProblem` confere uma resposta `application/problem+json` pelo status e pelo tipo.'),
      },
      {
        id: 'cli',
        icon: 'terminal',
        wide: true,
        title: l('The fuzzer as a command', 'O fuzzer como comando'),
        text: l(
          '`tupik-fuzz <module>` runs on any module that exports the app, takes principals and fixtures from JSON files and exits with 1 on failures, ready for CI.',
          'O `tupik-fuzz <módulo>` roda em qualquer módulo que exporte o app, lê principais e fixtures de arquivos JSON e sai com código 1 quando há falha, pronto para o CI.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('One file covers the basics', 'Um arquivo cobre o básico'),
      lead: l('A request test, the generated access cases and a fuzz run, side by side.', 'Um teste de requisição, os casos de acesso gerados e uma rodada de fuzz, lado a lado.'),
    },
    points: [
      l('A fixture names a valid request and a record owned by `principals.owner`.', 'Uma fixture descreve uma requisição válida e um registro que pertence a `principals.owner`.'),
      l('`principals.anonymous` sends a CSRF token so writes still reach the 401 of access.', '`principals.anonymous` envia um token CSRF para que as escritas ainda cheguem à verificação de acesso e recebam o 401.'),
      l('`formatFuzzReport` turns the report into readable text for the CI log.', '`formatFuzzReport` transforma o relatório em texto legível para o log do CI.'),
    ],
    code: usage,
    label: 'notes.test.ts',
  },
  cta: {
    title: l('Catch broken access before your users do', 'Encontre acessos quebrados antes que os usuários encontrem'),
    lead: l('Install it as a dev dependency and generate the access tests for one module.', 'Instale como dependência de desenvolvimento e gere os testes de acesso de um módulo.'),
  },
};
