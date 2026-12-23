import { l } from '../i18n';
import { code, list, p, section, type ContentGuide } from '../guide-blocks';
import d1App from '../snippets/d1-app.fragment.ts?raw';
import validatorsApp from '../snippets/validators-app.fragment.ts?raw';
import mcpApp from '../snippets/mcp-app.fragment.ts?raw';
import mcpCall from '../snippets/mcp-call.txt?raw';

/** Receitas de dados: D1 com Drizzle, Zod e Valibot, MCP. Exemplos conferidos com tsc (drizzle e valibot por stubs). */

const d1Drizzle: ContentGuide = {
  slug: 'recipes/d1-drizzle',
  lead: l(
    'Cloudflare D1 with Drizzle: bindings checked at startup, the owner checked before the handler and again in the query.',
    'Cloudflare D1 com Drizzle: bindings conferidos na inicialização, o dono conferido antes do handler e de novo na consulta.',
  ),
  sections: [
    section(
      l('Validate the bindings', 'Validar os bindings'),
      p(
        '<a href="/docs/env/"><code>@tupik/env</code></a> declares <code>DB: binding.d1()</code>. <code>withEnv</code> checks it on the first request of each isolate; a missing binding answers a generic 500 and logs the problem once. Handlers read the typed value with <code>getEnv&lt;Vars&gt;(ctx)</code>.',
        'O <a href="/docs/env/"><code>@tupik/env</code></a> declara <code>DB: binding.d1()</code>. O <code>withEnv</code> confere na primeira requisição de cada isolate; um binding ausente responde com um 500 genérico, e o problema vai para o log uma vez. Os handlers leem o valor tipado com <code>getEnv&lt;Vars&gt;(ctx)</code>.',
      ),
    ),
    section(
      l('Owner in two places', 'Dono em dois lugares'),
      p(
        '<code>access.owner</code> loads only the owner id and runs before the handler: a note of another user answers 404, so its existence is not revealed. The handler query also filters by <code>ctx.principal.id</code>. If someone later removes the rule, the query is still safe.',
        'O <code>access.owner</code> carrega só o id do dono e roda antes do handler: a nota de outro usuário responde 404, sem revelar que existe. A consulta do handler também filtra por <code>ctx.principal.id</code>. Se a regra for removida depois, a consulta continua segura.',
      ),
      p(
        'Select the columns you return. A <code>select()</code> of the whole row is what <a href="/docs/lint/"><code>tupik/no-raw-row-response</code></a> warns about; a response schema also cuts undeclared fields.',
        'Selecione as colunas que devolve. Um <code>select()</code> que traz a linha inteira é o que o <a href="/docs/lint/"><code>tupik/no-raw-row-response</code></a> aponta; um schema de resposta também corta campos não declarados.',
      ),
      code(d1App, 'worker.ts'),
    ),
    section(
      l('Sessions on the same database', 'Sessões no mesmo banco'),
      p(
        '<code>D1SessionStore</code> keeps sessions in a <code>tupik_sessions</code> table. Run <code>D1SessionStore.schema()</code> once as a migration (it returns the SQL). Revocation is immediate because D1 is consistent.',
        'O <code>D1SessionStore</code> guarda as sessões numa tabela <code>tupik_sessions</code>. Rode <code>D1SessionStore.schema()</code> uma vez como migration (ele devolve o SQL). A revogação é imediata porque o D1 é consistente.',
      ),
    ),
    section(
      l('What can go wrong', 'O que pode dar errado'),
      list(
        l(
          'The owner query and the handler query run separately. Keep the owner filter in the handler query so a race or a missing rule cannot leak a row.',
          'A consulta do dono e a do handler rodam separadas. Mantenha o filtro de dono na consulta do handler para que uma condição de corrida ou uma regra ausente não vaze a linha.',
        ),
        l(
          '<code>getEnv</code> throws when the runtime passed no env (tests without bindings). In tests, call <code>app.fetch(request, env)</code> with a fake env.',
          'O <code>getEnv</code> lança erro quando o runtime não passou env (testes sem bindings). Nos testes, chame <code>app.fetch(request, env)</code> com um env falso.',
        ),
        l(
          'Expired sessions stay in the table until <code>purgeExpired()</code> runs. Call it from a Cron Trigger.',
          'Sessões vencidas ficam na tabela até o <code>purgeExpired()</code> rodar. Chame-o num Cron Trigger.',
        ),
      ),
    ),
  ],
};

const validators: ContentGuide = {
  slug: 'recipes/validators',
  lead: l(
    'Use Zod or Valibot schemas as they are, classify the personal fields and turn the schemas into JSON Schema for OpenAPI and response shaping.',
    'Use schemas Zod ou Valibot como estão, classifique os campos pessoais e transforme os schemas em JSON Schema para o OpenAPI e o corte da resposta.',
  ),
  sections: [
    section(
      l('Any Standard Schema', 'Qualquer Standard Schema'),
      p(
        'Zod, Valibot and ArkType implement Standard Schema v1, so they go straight into <code>schema: { body, query, params, headers, response }</code>. <code>ctx.body</code> gets the output type of the schema. Without a <code>params</code> schema, <code>ctx.params</code> is a <code>Record&lt;string, string&gt;</code>.',
        'Zod, Valibot e ArkType implementam Standard Schema v1, então entram direto em <code>schema: { body, query, params, headers, response }</code>. O <code>ctx.body</code> recebe o tipo de saída do schema. Sem schema de <code>params</code>, <code>ctx.params</code> é um <code>Record&lt;string, string&gt;</code>.',
      ),
      p(
        'A project with no validator library does not need this recipe: the builders of <code>@tupik/schema/builders</code> (<code>s.object</code>, <code>s.string</code>, <code>.pii()</code>, <code>.secret()</code>) are Standard Schema too, expose their own JSON Schema and need no converter. Use Zod or Valibot for schemas you already have, and where a field needs a <code>refine</code> or a <code>transform</code>, which the builders leave out.',
        'Um projeto sem biblioteca de validação não precisa desta receita: os builders do <code>@tupik/schema/builders</code> (<code>s.object</code>, <code>s.string</code>, <code>.pii()</code>, <code>.secret()</code>) também são Standard Schema, expõem o próprio JSON Schema e dispensam conversor. Use Zod ou Valibot para os schemas que você já tem e onde um campo precisa de <code>refine</code> ou <code>transform</code>, que os builders deixam de fora.',
      ),
    ),
    section(
      l('Classify the fields', 'Classificar os campos'),
      p(
        '<code>classify(schema, { email: \'pii\', diagnosis: \'health\' })</code> records the classes on the schema itself and returns the same schema. Paths are typed from the schema output and use dots (<code>\'address.street\'</code>). The classes travel to the logger, the audit, OpenAPI (<code>x-data-class</code>) and MCP. Fields marked <code>secret</code> never appear in a response.',
        '<code>classify(schema, { email: \'pii\', diagnosis: \'health\' })</code> grava as classes no próprio schema e devolve o mesmo schema. Os caminhos são tipados pela saída do schema e usam ponto (<code>\'address.street\'</code>). As classes chegam ao logger, à auditoria, ao OpenAPI (<code>x-data-class</code>) e ao MCP. Campos marcados como <code>secret</code> nunca aparecem numa resposta.',
      ),
    ),
    section(
      l('JSON Schema', 'JSON Schema'),
      p(
        'Response shaping (<code>response: \'strip\'</code>, the default) needs the field list of the response schema. Tupik first reads the JSON Schema the schema exposes itself (a <code>jsonSchema</code> property or Standard JSON Schema in <code>~standard.jsonSchema</code>, which Zod 4 and the builders have), then <code>createApp({ schemaConverter })</code>. For a schema with neither, pass <code>classify(schema, classes, { fields: [...] })</code>.',
        'O corte da resposta (<code>response: \'strip\'</code>, o padrão) precisa da lista de campos do schema de resposta. O Tupik lê primeiro o JSON Schema que o próprio schema expõe (uma propriedade <code>jsonSchema</code> ou Standard JSON Schema em <code>~standard.jsonSchema</code>, que o Zod 4 e os builders têm) e depois o <code>createApp({ schemaConverter })</code>. Para um schema sem nenhum dos dois, passe <code>classify(schema, classes, { fields: [...] })</code>.',
      ),
      p(
        '<code>generateOpenApiDocument</code> uses its <code>schemaConverter</code> first and the schema\'s own JSON Schema otherwise. Without either it throws (<code>onMissingConverter: \'warn\'</code> emits <code>{}</code> instead). When you mix libraries, pick the converter by <code>~standard.vendor</code>, as below.',
        'O <code>generateOpenApiDocument</code> usa primeiro o seu <code>schemaConverter</code> e, sem ele, o JSON Schema do próprio schema. Sem nenhum dos dois ele lança erro (<code>onMissingConverter: \'warn\'</code> emite <code>{}</code>). Quando misturar bibliotecas, escolha o conversor pelo <code>~standard.vendor</code>, como abaixo.',
      ),
      code(validatorsApp, 'patients.ts'),
    ),
    section(
      l('What can go wrong', 'O que pode dar errado'),
      list(
        l(
          'Zod 3 has no <code>z.toJSONSchema</code> and no Standard JSON Schema. Use <code>zod-to-json-schema</code> as the converter, or move to Zod 4.',
          'O Zod 3 não tem <code>z.toJSONSchema</code> nem Standard JSON Schema. Use o <code>zod-to-json-schema</code> como conversor, ou migre para o Zod 4.',
        ),
        l(
          'An open object (<code>additionalProperties</code> allowed, or <code>.passthrough()</code>) cannot be stripped: Tupik keeps it whole. Close response objects.',
          'Um objeto aberto (com <code>additionalProperties</code> permitido, ou com <code>.passthrough()</code>) não pode ser cortado: o Tupik o mantém inteiro. Feche os objetos de resposta.',
        ),
        l(
          'Async refinements make validation asynchronous and cost an <code>await</code> per request. Keep request schemas synchronous where you can (see <a href="/docs/performance/">Performance</a>).',
          'Refinamentos assíncronos tornam a validação assíncrona e custam um <code>await</code> por requisição. Mantenha os schemas de entrada síncronos quando puder (veja <a href="/docs/performance/">Desempenho</a>).',
        ),
      ),
    ),
  ],
};

const mcpRecipe: ContentGuide = {
  slug: 'recipes/mcp',
  lead: l(
    'Give an AI agent a few routes of your API. It gets the same access rules as any client and no health data unless you release it.',
    'Dê a um agente de IA algumas rotas da sua API. Ele recebe as mesmas regras de acesso de qualquer cliente e nenhum dado de saúde, a menos que você libere.',
  ),
  sections: [
    section(
      l('1. Pick the routes', '1. Escolher as rotas'),
      p(
        'Mark the routes the agent may call with <code>tags: [\'mcp\']</code>. Everything else stays invisible. Prefer read routes: GET is marked read-only, while PUT, PATCH and DELETE carry the destructive hint.',
        'Marque as rotas que o agente pode chamar com <code>tags: [\'mcp\']</code>. O resto fica invisível. Prefira rotas de leitura: GET sai marcada como somente leitura, enquanto PUT, PATCH e DELETE recebem a dica de destrutiva.',
      ),
    ),
    section(
      l('2. Classify what is sensitive', '2. Classificar o que é sensível'),
      p(
        'Classify the response schema. By default <code>pii</code> and <code>health</code> fields are removed from the tool result and listed in <code>_meta[\'tupik/removed\']</code>. <code>allowDataClasses: [\'pii\']</code> releases names and e-mails here; the diagnosis stays out. <code>secret</code> never goes.',
        'Classifique o schema de resposta. Por padrão os campos <code>pii</code> e <code>health</code> saem do resultado da ferramenta e ficam listados em <code>_meta[\'tupik/removed\']</code>. Com <code>allowDataClasses: [\'pii\']</code>, nome e e-mail são liberados; o diagnóstico continua fora. <code>secret</code> nunca vai.',
      ),
    ),
    section(
      l('3. Mount the server', '3. Montar o servidor'),
      p(
        'Serve <code>mcp.fetch</code> on <code>/mcp</code> next to the app. <code>allowedOrigins</code> lists the browser origins that may call it; requests without <code>Origin</code> (server agents) pass.',
        'Sirva o <code>mcp.fetch</code> em <code>/mcp</code> ao lado do app. O <code>allowedOrigins</code> lista as origens de navegador que podem chamar; requisições sem <code>Origin</code> (agentes em servidor) passam.',
      ),
      code(mcpApp, 'worker.ts'),
    ),
    section(
      l('4. Call a tool', '4. Chamar uma ferramenta'),
      p(
        'The tool name is the route\'s operation id. The call becomes <code>GET /patients/p1</code> with the <code>authorization</code> header of the MCP request. Without a token the result is <code>UNAUTHORIZED</code>; for a patient of another doctor it is <code>NOT_FOUND</code>.',
        'O nome da ferramenta é o operation id da rota. A chamada vira <code>GET /patients/p1</code> com o header <code>authorization</code> da requisição MCP. Sem token, o resultado é <code>UNAUTHORIZED</code>; para o paciente de outro médico, é <code>NOT_FOUND</code>.',
      ),
      code(mcpCall, 'request.http'),
    ),
    section(
      l('What can go wrong', 'O que pode dar errado'),
      list(
        l(
          'An unclassified field goes to the model. Run <a href="/docs/audit/"><code>tupik audit</code></a> to list routes that return personal data, and classify before tagging.',
          'Campo sem classe vai para o modelo. Rode o <a href="/docs/audit/"><code>tupik audit</code></a> para listar as rotas que devolvem dado pessoal, e classifique antes de marcar.',
        ),
        l(
          'A token with wide scopes gives the agent wide access. Issue agent tokens with the smallest scope, for example with <a href="/docs/middleware/api-key/"><code>apiKey</code></a> scopes.',
          'Um token com escopo amplo dá ao agente acesso amplo. Emita tokens de agente com o menor escopo possível, por exemplo com os escopos do <a href="/docs/middleware/api-key/"><code>apiKey</code></a>.',
        ),
        l(
          'Batches, GET streams and sessions are not offered. Clients that need them get an error or 405.',
          'Lotes, streams por GET e sessões não são oferecidos. Clientes que precisam disso recebem erro ou 405.',
        ),
      ),
      p('Full option list: <a href="/docs/mcp/">MCP server</a>.', 'Lista completa de opções: <a href="/docs/mcp/">Servidor MCP</a>.'),
    ),
  ],
};

export const dataRecipes: readonly ContentGuide[] = [d1Drizzle, validators, mcpRecipe];
