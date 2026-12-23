import { l } from '../i18n';
import type { PackageLanding } from './types';

const usage = `import { createApp, createModule } from '@tupik/core';
import { createMcpServer } from '@tupik/mcp';

const patients = createModule('/patients').get('/:id', {
  access: { owner: (ctx) => findPatient(ctx.params.id)?.doctorId },
  tags: ['mcp'], // opt-in: only tagged routes become tools
  schema: { response: { 200: Patient } }, // email is pii, diagnosis is health
  handler: (ctx) => findPatient(ctx.params.id),
});
const app = createApp({ authenticate: bearerUser }).register(patients);

const mcp = createMcpServer(app, { name: 'clinic', version: '1.0.0' });

export default {
  fetch: (request: Request) =>
    new URL(request.url).pathname === '/mcp' ? mcp.fetch(request) : app.fetch(request),
};`;

export const mcp: PackageLanding = {
  slug: 'mcp',
  name: '@tupik/mcp',
  icon: 'terminal',
  tagline: l('Your Tupik routes as MCP tools, behind the same access rules.', 'Suas rotas Tupik como ferramentas MCP, atrás das mesmas regras de acesso.'),
  title: l('Give agents your API, ', 'Dê sua API aos agentes, '),
  accent: l('with sensitive fields kept out.', 'com os campos sensíveis fora.'),
  lead: l(
    'Tag a route and it becomes an MCP tool. Every call goes through `app.fetch`, so the principal, access rules and validation still apply, and `pii` and `health` fields are removed before the model sees them.',
    'Marque uma rota e ela vira uma ferramenta MCP. Cada chamada passa pelo `app.fetch`, então o principal, as regras de acesso e a validação continuam valendo, e os campos `pii` e `health` saem antes de chegar ao modelo.',
  ),
  description: l(
    'MCP server (Streamable HTTP, JSON-RPC 2.0) generated from a Tupik app: opt-in routes become tools that run through the app access rules, with pii and health fields removed.',
    'Servidor MCP (Streamable HTTP, JSON-RPC 2.0) gerado de um app Tupik: rotas escolhidas viram ferramentas que passam pelas regras de acesso do app, sem os campos pii e health.',
  ),
  install: 'npm i @tupik/mcp',
  docs: { label: l('Read the MCP docs', 'Ler a documentação'), href: '/docs/mcp/' },
  facts: [
    { value: l('0', '0'), label: l('tools until you opt a route in', 'ferramentas até você escolher uma rota') },
    { value: l('4', '4'), label: l('MCP protocol versions on one endpoint, from 2025-03-26 to 2026-07-28', 'versões do protocolo MCP no mesmo endpoint, da 2025-03-26 à 2026-07-28') },
    { value: l('5', '5'), label: l('methods: server/discover, initialize, ping, tools/list, tools/call', 'métodos: server/discover, initialize, ping, tools/list, tools/call') },
    { value: l('0', '0'), label: l('MCP SDK dependencies, runs wherever fetch does', 'dependências de SDK MCP, roda onde houver fetch') },
  ],
  benefits: {
    heading: {
      eyebrow: l('Why this package', 'Por que este pacote'),
      title: l('One set of rules for people and agents', 'Um conjunto de regras para pessoas e agentes'),
      lead: l('No second API to secure, no copy of your permissions.', 'Nenhuma segunda API para proteger, nenhuma cópia das permissões.'),
    },
    items: [
      {
        id: 'same-rules',
        icon: 'shield-check',
        wide: true,
        title: l('A tool call is a request to your app', 'Chamar uma ferramenta é uma requisição ao app'),
        text: l(
          '`tools/call` runs the route through `app.fetch` with the `authorization` and `cookie` headers of the MCP request. No principal gets `UNAUTHORIZED`; someone else\'s record gets `NOT_FOUND`.',
          'O `tools/call` executa a rota pelo `app.fetch` com os headers `authorization` e `cookie` da requisição MCP. Sem principal, a resposta é `UNAUTHORIZED`; o registro de outra pessoa retorna `NOT_FOUND`.',
        ),
      },
      {
        id: 'data-classes',
        icon: 'eye-off',
        title: l('Sensitive fields stay home', 'Campos sensíveis ficam de fora'),
        text: l(
          'Fields classified `pii` or `health` are removed and listed in `_meta[\'tupik/removed\']`. `allowDataClasses` releases them; `secret` is always removed.',
          'Campos classificados como `pii` ou `health` são removidos e listados em `_meta[\'tupik/removed\']`. O `allowDataClasses` libera esses campos; `secret` é sempre removido.',
        ),
      },
      {
        id: 'opt-in',
        icon: 'tag',
        title: l('Opt-in, route by route', 'Por escolha, rota a rota'),
        text: l('Only routes tagged `mcp` become tools, or a list of `\'METHOD /path\'`. An unknown entry throws at startup.', 'Só rotas com a tag `mcp` viram ferramentas, ou uma lista de `\'METHOD /path\'`. Uma entrada desconhecida lança um erro na inicialização.'),
      },
      {
        id: 'schemas',
        icon: 'file-text',
        title: l('Input schema from the contract', 'Schema de entrada vindo do contrato'),
        text: l('Each tool takes `params`, `query` and `body` exactly as the route declares them. Names come from the operation id.', 'Cada ferramenta recebe `params`, `query` e `body` como a rota declara. O nome vem do operation id.'),
      },
      {
        id: 'hints',
        icon: 'info',
        title: l('Annotations from the method', 'Anotações pelo método'),
        text: l('`GET` is read-only and idempotent, `DELETE` is destructive. The model sees the hints without extra config.', '`GET` é somente leitura e idempotente, `DELETE` é destrutivo. O modelo vê as dicas sem configuração extra.'),
      },
      {
        id: 'origin',
        icon: 'globe',
        title: l('DNS rebinding guard', 'Proteção contra DNS rebinding'),
        text: l('A request with an `Origin` header must match `allowedOrigins`, or it gets 403.', 'Uma requisição com header `Origin` precisa estar em `allowedOrigins`, senão recebe 403.'),
      },
      {
        id: 'stateless',
        icon: 'cloud',
        wide: true,
        title: l('Stateless Streamable HTTP', 'Streamable HTTP sem estado'),
        text: l(
          'One `POST` endpoint speaking JSON-RPC 2.0. No sessions and no streams to keep, so it fits a Cloudflare Worker, Node.js or Bun the same way.',
          'Um único endpoint `POST` fala JSON-RPC 2.0. Não há sessões nem streams para manter, então ele funciona do mesmo jeito num Worker da Cloudflare, no Node.js ou no Bun.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('Tag the route, mount the endpoint', 'Marque a rota, monte o endpoint'),
      lead: l('The tool below is `getPatientsById`, generated from the route.', 'A ferramenta abaixo é `getPatientsById`, gerada a partir da rota.'),
    },
    points: [
      l('The doctor gets the record without `email` and `diagnosis`.', 'O médico recebe o registro sem `email` e `diagnosis`.'),
      l('Errors from the app come back as tool results with `isError: true`.', 'Erros do app voltam como resultado da ferramenta com `isError: true`.'),
      l('`schemaConverter` turns any Standard Schema into the tool JSON Schema.', 'O `schemaConverter` transforma qualquer Standard Schema no JSON Schema da ferramenta.'),
    ],
    code: usage,
    label: 'worker.ts',
  },
  comparison: {
    heading: {
      eyebrow: l('Compared', 'Comparado'),
      title: l('Versus a hand-written MCP server', 'Frente a um servidor MCP escrito à mão'),
    },
    columns: ['@tupik/mcp', 'Hand-written MCP server'],
    rows: [
      { feature: l('Reuses the app access rules', 'Reaproveita as regras de acesso do app'), cells: [true, false] },
      { feature: l('Tool schemas follow the route contract', 'Schemas seguem o contrato da rota'), cells: [true, false] },
      { feature: l('Removes pii and health fields by default', 'Remove campos pii e health por padrão'), cells: [true, false] },
      { feature: l('Free-form tools outside your routes', 'Ferramentas livres fora das rotas'), cells: [false, true] },
    ],
  },
  cta: {
    title: l('Open your API to agents, safely', 'Abra sua API para agentes com segurança'),
    lead: l('Install it, tag one read-only route and call `tools/list`.', 'Instale, marque uma rota de leitura e chame `tools/list`.'),
  },
};
