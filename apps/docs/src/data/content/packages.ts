import { l } from '../i18n';
import { code, list, note, p, section, table, type ContentGuide } from '../guide-blocks';
import { performanceGuide } from './performance';
import honoMount from '../snippets/hono-mount.ts?raw';
import honoAuth from '../snippets/hono-auth.fragment.ts?raw';
import envDefine from '../snippets/env-define.fragment.ts?raw';
import envNode from '../snippets/env-node.fragment.ts?raw';
import envWorkers from '../snippets/env-workers.fragment.ts?raw';
import mcpServer from '../snippets/mcp-server.fragment.ts?raw';

/** Páginas de pacotes escritas como dados: hono, env e mcp (performance vem de performance.ts). */

const hono: ContentGuide = {
  slug: 'hono',
  lead: l(
    'Mount a Tupik app in an existing Hono app and move the API one route at a time.',
    'Monte um app Tupik num app Hono que já existe e mova a API uma rota de cada vez.',
  ),
  sections: [
    section(
      l('What it does', 'O que faz'),
      p(
        '<code>@tupik/hono</code> serves part of a Hono app with Tupik. The Hono request, the bindings (<code>c.env</code>) and the execution context (<code>c.executionCtx</code>, for <code>waitUntil</code>) reach Tupik as <code>ctx.req</code> and <code>ctx.runtime</code>. The Tupik <code>Response</code>, headers and streams included, goes back to Hono as is. It works wherever Hono runs: Cloudflare Workers, Bun, Deno and Node.js.',
        'O <code>@tupik/hono</code> serve parte de um app Hono com o Tupik. A requisição do Hono, os bindings (<code>c.env</code>) e o contexto de execução (<code>c.executionCtx</code>, para o <code>waitUntil</code>) chegam ao Tupik como <code>ctx.req</code> e <code>ctx.runtime</code>. A <code>Response</code> do Tupik, com headers e streams, volta intacta ao Hono. Funciona onde o Hono roda: Cloudflare Workers, Bun, Deno e Node.js.',
      ),
      code('npm install @tupik/hono @tupik/core hono', 'terminal'),
      p(
        '<code>hono</code> (<code>^4.10.0</code> or <code>^5.0.0</code>) is a peer dependency: the adapter uses the one your app already has.',
        'O <code>hono</code> (<code>^4.10.0</code> ou <code>^5.0.0</code>) é uma peer dependency: o adaptador usa o que o seu app já tem.',
      ),
      code(honoMount, 'server.ts'),
    ),
    section(
      l('Options', 'Opções'),
      table(
        l('@tupik/hono options', 'opções do @tupik/hono'),
        [l('Option', 'Opção'), l('Default', 'Padrão'), l('Effect', 'Efeito')],
        [
          [
            '<code>basePath</code> (<code>tupikHandler</code>)',
            l('prefix of <code>hono.route</code>', 'prefixo do <code>hono.route</code>'),
            l('Removed from the path before Tupik matches it.', 'Sai do caminho antes de o Tupik procurar a rota.'),
          ],
          [
            '<code>fallthrough</code>',
            '<code>false</code>',
            l(
              'Paths with no Tupik route go to the next Hono handler instead of a Tupik 404.',
              'Caminho sem rota no Tupik vai para o próximo handler do Hono em vez do 404 do Tupik.',
            ),
          ],
        ],
      ),
      p(
        "Only unmatched paths fall through: a 404 from a handler or from <code>access.owner</code> stays a 404. <code>fallthrough</code> registers the app's <code>notFound</code>, so do not set your own.",
        'Só o caminho sem rota passa adiante: o 404 de um handler ou do <code>access.owner</code> continua 404. O <code>fallthrough</code> registra o <code>notFound</code> do app, então não defina o seu.',
      ),
    ),
    section(
      l('Reusing the Hono user', 'Aproveitar o usuário do Hono'),
      code(honoAuth, 'auth.ts'),
      p(
        "The principal your Hono auth middleware already resolved feeds Tupik's <code>access</code> (401, 403 and the owner 404). A request that did not come through the adapter is anonymous.",
        'O principal que o middleware de login do Hono já resolveu alimenta o <code>access</code> do Tupik (401, 403 e o 404 do dono). Requisição que não passou pelo adaptador é anônima.',
      ),
    ),
    section(
      l('Migrating from Hono', 'Migrar do Hono'),
      list(
        l(
          "<strong>Mount first, move nothing.</strong> Create an empty Tupik app and mount it with <code>fallthrough: true</code> before the Hono routes of that area: <code>hono.route('/api', toHono(tupikApp, { fallthrough: true }))</code>. Every request still reaches Hono.",
          "<strong>Monte antes, sem mover nada.</strong> Crie um app Tupik vazio e monte com <code>fallthrough: true</code> antes das rotas Hono daquela área: <code>hono.route('/api', toHono(tupikApp, { fallthrough: true }))</code>. Toda requisição ainda chega ao Hono.",
        ),
        l(
          '<strong>Bridge auth.</strong> Pass <code>honoAuthenticate(...)</code> to <code>createApp</code>, reading what your Hono middleware sets.',
          '<strong>Ligue o login.</strong> Passe <code>honoAuthenticate(...)</code> ao <code>createApp</code>, lendo o que o seu middleware do Hono guarda.',
        ),
        l(
          '<strong>Move one route.</strong> Rewrite it as a Tupik route with its <code>access</code> and schemas, then delete the Hono one. Path and response stay the same; the client does not notice.',
          '<strong>Mova uma rota.</strong> Reescreva como rota Tupik com <code>access</code> e schemas e apague a do Hono. Caminho e resposta ficam iguais; o cliente não percebe.',
        ),
        l(
          '<strong>Mind the methods.</strong> A path that exists in Tupik with another method answers 405. Move all methods of a path together, or declare the remaining Hono route before the mount.',
          '<strong>Cuidado com os métodos.</strong> Um caminho que existe no Tupik com outro método responde 405. Mova todos os métodos de um caminho juntos ou declare a rota Hono que sobrou antes da montagem.',
        ),
        l(
          '<strong>Check the contract.</strong> Run <code>tupik-contract snapshot</code> on the Tupik app after each move and <code>--fail-on-breaking</code> in CI.',
          '<strong>Confira o contrato.</strong> Rode <code>tupik-contract snapshot</code> no app Tupik depois de cada rota movida, e <code>--fail-on-breaking</code> no CI.',
        ),
        l(
          '<strong>Finish.</strong> When the area is empty in Hono, drop <code>fallthrough</code>, or serve the Tupik app directly with <code>@tupik/edge</code>.',
          '<strong>Termine.</strong> Quando a área estiver vazia no Hono, tire o <code>fallthrough</code> ou sirva o app Tupik direto com o <code>@tupik/edge</code>.',
        ),
      ),
      table(
        l('Hono to Tupik', 'Do Hono para o Tupik'),
        [l('Hono', 'Hono'), l('Tupik', 'Tupik')],
        [
          ["<code>app.post('/x', zValidator('json', s), h)</code>", "<code>.post('/x', { schema: { body: s }, access, handler })</code>"],
          [
            l('<code>requireAuth</code> middleware per route', 'middleware <code>requireAuth</code> rota a rota'),
            l("<code>access: 'authenticated'</code> (required on every route)", "<code>access: 'authenticated'</code> (obrigatório em toda rota)"),
          ],
          ["<code>c.req.valid('json')</code>", '<code>ctx.body</code>'],
          [
            '<code>c.json(data, 201)</code>',
            l('<code>ctx.status(201).json(data)</code> or return the object', '<code>ctx.status(201).json(data)</code> ou devolver o objeto'),
          ],
          ['<code>c.env.DB</code>', '<code>getEnv&lt;Env&gt;(ctx).DB</code> (<code>@tupik/edge</code>)'],
          ['<code>c.executionCtx.waitUntil(p)</code>', '<code>ctx.runtime.executionCtx?.waitUntil(p)</code>'],
        ],
      ),
      note(
        'A Hono middleware that reads the body before the mount (<code>c.req.json()</code>, a validator) consumes it. Validate in Tupik instead. Hono middleware declared before the mount (CORS, logger, auth) also runs for Tupik routes.',
        'Middleware do Hono que lê o corpo antes da montagem (<code>c.req.json()</code>, um validador) consome o corpo. Valide no Tupik. Middleware do Hono declarado antes da montagem (CORS, logger, login) também roda nas rotas do Tupik.',
      ),
    ),
  ],
};

const env: ContentGuide = {
  slug: 'env',
  lead: l(
    'Declare variables, secrets and bindings once. If one is missing, the app stops at startup on Node.js, Bun and Deno, and every request answers 500 on Workers.',
    'Declare variáveis, segredos e bindings uma vez. Se alguma faltar, o app para na inicialização no Node.js, Bun e Deno, e toda requisição recebe 500 no Workers.',
  ),
  sections: [
    section(
      l('Declare', 'Declarar'),
      code('npm install @tupik/env', 'terminal'),
      code(envDefine, 'env.ts'),
      p(
        'Zero dependencies and no <code>node:*</code> imports. <code>D1Database</code> and <code>KVNamespace</code> come from <code>@cloudflare/workers-types</code>; without them, <code>binding.d1()</code> types the binding by its shape.',
        'Zero dependências e sem imports <code>node:*</code>. <code>D1Database</code> e <code>KVNamespace</code> vêm do <code>@cloudflare/workers-types</code>; sem eles, <code>binding.d1()</code> tipa o binding pelo formato.',
      ),
    ),
    section(
      l('Node.js, Bun and Deno', 'Node.js, Bun e Deno'),
      p(
        'Call <code>parse()</code> before <code>serve</code>. It reads <code>process.env</code>, <code>Bun.env</code> or <code>Deno.env</code>; <code>serve</code> itself does not change. If a value is invalid, <code>parse()</code> throws and the process exits before it listens.',
        'Chame <code>parse()</code> antes do <code>serve</code>. Ele lê <code>process.env</code>, <code>Bun.env</code> ou <code>Deno.env</code>; o <code>serve</code> não muda. Se um valor for inválido, o <code>parse()</code> lança erro e o processo para antes de escutar a porta.',
      ),
      code(envNode, 'server.ts'),
    ),
    section(
      l('Cloudflare Workers', 'Cloudflare Workers'),
      code(envWorkers, 'worker.ts'),
      p(
        'The env is validated once per isolate, on the first request. If it is invalid, the problems are logged once and every request gets a generic <code>500 application/problem+json</code>: the app never runs half configured. Handlers read the typed values with <code>getEnv&lt;Vars&gt;(ctx)</code> from <code>@tupik/edge</code> (the raw <code>ctx.runtime.env</code> is <code>unknown</code>).',
        'O ambiente é validado uma vez por isolate, na primeira requisição. Se estiver inválido, os problemas vão para o log uma vez e toda requisição recebe um <code>500 application/problem+json</code> genérico: o app nunca roda com configuração incompleta. Os handlers leem os valores tipados com <code>getEnv&lt;Vars&gt;(ctx)</code> do <code>@tupik/edge</code> (o <code>ctx.runtime.env</code> bruto é <code>unknown</code>).',
      ),
    ),
    section(
      l('Public values for the browser', 'Valores públicos para o navegador'),
      p(
        '<code>publicEnv(definition, env, keys)</code> picks, by name, the variables the browser may know: the body of a <code>/config.json</code> route or the props of an island. The values are read when it runs, so one build serves every environment with its own values instead of freezing them at build time.',
        '<code>publicEnv(definition, env, keys)</code> escolhe, pelo nome, as variáveis que o navegador pode conhecer: o corpo de uma rota <code>/config.json</code> ou as props de uma ilha. Os valores são lidos na hora em que ele roda, então um único build serve todos os ambientes, cada um com os seus valores, em vez de congelá-los no build.',
      ),
      code(
        `import { defineEnv, oneOf, publicEnv, secret, url } from '@tupik/env';

const definition = defineEnv({ API_URL: url(), STAGE: oneOf(['staging', 'production']), SESSION_SECRET: secret({ minLength: 32 }) });
const env = definition.parse();

publicEnv(definition, env, ['API_URL', 'STAGE']); // { API_URL: 'https://api.example.com', STAGE: 'production' }
publicEnv(definition, env, ['SESSION_SECRET']); // «throws: declared with secret()|lança erro: declarado com secret()»`,
        'env.ts',
      ),
      list(
        l(
          'Only the names listed are copied. A <code>secret()</code>, a binding, a name <code>defineEnv</code> does not declare and a value that is not a string, a number or a boolean throw a <code>TypeError</code> that names the variable and never its value.',
          'Só os nomes listados são copiados. Um <code>secret()</code>, um binding, um nome que o <code>defineEnv</code> não declara e um valor que não é string, número nem booleano lançam um <code>TypeError</code> que diz o nome da variável e nunca o valor.',
        ),
        l(
          'An optional variable without a value is left out. A variable declared with a schema of your own carries no kind, so nothing marks it as a secret: declare secrets with <code>secret()</code>.',
          'Variável opcional sem valor fica de fora. Uma variável declarada com um schema próprio não carrega tipo de campo, então nada a marca como segredo. Declare os segredos com <code>secret()</code>.',
        ),
        l(
          'The whole recipe, with the route and the island side, is in <a href="/docs/pages/">Pages</a>, under "One build for every environment".',
          'A receita inteira, com a rota e o lado da ilha, está em <a href="/docs/pages/">Pages</a>, em "Um build para todos os ambientes".',
        ),
      ),
    ),
    section(
      l('What is checked', 'O que é conferido'),
      list(
        l(
          '<strong>Builders:</strong> <code>string({ minLength, pattern })</code>, <code>secret({ minLength })</code>, <code>url({ protocols })</code> (default http and https), <code>number({ integer, min, max })</code>, <code>boolean()</code> (<code>true/false</code>, <code>1/0</code>, <code>yes/no</code>, <code>on/off</code>), <code>oneOf([...])</code>. All take <code>optional</code> and <code>default</code>; <code>secret</code> has no default on purpose. An empty string counts as missing.',
          '<strong>Construtores:</strong> <code>string({ minLength, pattern })</code>, <code>secret({ minLength })</code>, <code>url({ protocols })</code> (padrão http e https), <code>number({ integer, min, max })</code>, <code>boolean()</code> (<code>true/false</code>, <code>1/0</code>, <code>yes/no</code>, <code>on/off</code>), <code>oneOf([...])</code>. Todos aceitam <code>optional</code> e <code>default</code>; <code>secret</code> não tem <code>default</code>, de propósito. Texto vazio conta como ausente.',
        ),
        l(
          '<strong>Any Standard Schema</strong> (Zod, Valibot, ArkType) works per variable, as long as it validates synchronously.',
          '<strong>Qualquer Standard Schema</strong> (Zod, Valibot, ArkType) serve por variável, desde que valide de forma síncrona.',
        ),
        l(
          '<strong>Bindings by shape:</strong> <code>binding.d1()</code> (prepare, batch), <code>kv()</code> (get, put, delete), <code>r2()</code> (get, put, head), <code>queue()</code> (send, sendBatch), <code>durableObject()</code> (idFromName, get), <code>rateLimit()</code> (limit), <code>service()</code> (fetch).',
          '<strong>Bindings pelo formato:</strong> <code>binding.d1()</code> (prepare, batch), <code>kv()</code> (get, put, delete), <code>r2()</code> (get, put, head), <code>queue()</code> (send, sendBatch), <code>durableObject()</code> (idFromName, get), <code>rateLimit()</code> (limit), <code>service()</code> (fetch).',
        ),
        l(
          '<strong>All problems at once:</strong> one <code>EnvError</code> with <code>issues: [{ key, message }]</code>. Messages never contain the values. <code>safeParse()</code> returns the result instead of throwing.',
          '<strong>Todos os problemas de uma vez:</strong> um <code>EnvError</code> com <code>issues: [{ key, message }]</code>. As mensagens nunca trazem os valores. O <code>safeParse()</code> devolve o resultado em vez de lançar.',
        ),
      ),
    ),
    section(
      l('Types and leaks', 'Tipos e vazamentos'),
      p(
        "Values are inferred: <code>vars.JWT_SECRET</code> is <code>string</code>, <code>vars.MODE</code> is <code>'development' | 'production'</code>, and <code>InferEnv&lt;typeof env&gt;</code> names the whole object. The parsed object is frozen. <code>JSON.stringify(vars)</code> and <code>console.log(vars)</code> show secrets as <code>'[redacted]'</code> and bindings as <code>'[binding]'</code>.",
        "Os tipos são inferidos: <code>vars.JWT_SECRET</code> é <code>string</code>, <code>vars.MODE</code> é <code>'development' | 'production'</code>, e <code>InferEnv&lt;typeof env&gt;</code> nomeia o objeto inteiro. O objeto é congelado. <code>JSON.stringify(vars)</code> e <code>console.log(vars)</code> mostram segredos como <code>'[redacted]'</code> e bindings como <code>'[binding]'</code>.",
      ),
      note(
        'A secret read on its own (<code>vars.JWT_SECRET</code>) is a plain string. Never log it.',
        'Um segredo lido sozinho (<code>vars.JWT_SECRET</code>) é uma string comum. Nunca o coloque no log.',
      ),
    ),
  ],
};

const mcp: ContentGuide = {
  slug: 'mcp',
  lead: l(
    'Routes become tools for AI agents, with the same access rules and no personal data by default.',
    'As rotas viram ferramentas para agentes de IA, com as mesmas regras de acesso e sem dado pessoal por padrão.',
  ),
  sections: [
    section(
      l('Create the server', 'Criar o servidor'),
      code('npm install @tupik/mcp @tupik/core', 'terminal'),
      code(mcpServer, 'worker.ts'),
      p(
        "Tools are opt-in: <code>tags: ['mcp']</code> on the route, or <code>tools: ['GET /patients/:id']</code>. An unknown entry in <code>tools</code> throws. The input schema of a tool is <code>{ params, query, body }</code> from the route contract, and the method sets the read-only and destructive hints.",
        "As ferramentas são opt-in: <code>tags: ['mcp']</code> na rota, ou <code>tools: ['GET /patients/:id']</code>. Uma entrada desconhecida em <code>tools</code> lança erro. O input schema da ferramenta é <code>{ params, query, body }</code> extraído do contrato da rota, e o método define as dicas de somente leitura e destrutiva.",
      ),
    ),
    section(
      l('Same rules as any client', 'As mesmas regras de qualquer cliente'),
      p(
        "A tool call is a request to <code>app.fetch</code> with the <code>authorization</code> and <code>cookie</code> headers of the MCP request. The access rule, the principal, validation and response shaping run as for any client: no principal gives <code>UNAUTHORIZED</code>, someone else's record gives <code>NOT_FOUND</code>.",
        'A chamada de ferramenta é uma requisição ao <code>app.fetch</code> com os headers <code>authorization</code> e <code>cookie</code> da requisição MCP. Regra de acesso, principal, validação e corte da resposta valem como para qualquer cliente: sem principal, o resultado é <code>UNAUTHORIZED</code>, e o registro de outro usuário resulta em <code>NOT_FOUND</code>.',
      ),
      p(
        "Fields classified <code>pii</code> and <code>health</code> are removed from the result and listed in <code>_meta['tupik/removed']</code>, unless <code>allowDataClasses: ['pii']</code> releases them. <code>secret</code> never goes.",
        "Campos classificados como <code>pii</code> e <code>health</code> saem do resultado e ficam listados em <code>_meta['tupik/removed']</code>, salvo se <code>allowDataClasses: ['pii']</code> os liberar. <code>secret</code> nunca vai.",
      ),
    ),
    section(
      l('Options', 'Opções'),
      table(
        l('createMcpServer options', 'opções do createMcpServer'),
        [l('Option', 'Opção'), l('Default', 'Padrão'), l('Purpose', 'Para que serve')],
        [
          ['<code>tools</code>', "<code>{ tag: 'mcp' }</code>", l("Routes with that tag, or a list of <code>'METHOD /path'</code>.", "Rotas com essa marca, ou uma lista de <code>'METHOD /path'</code>.")],
          ['<code>allowDataClasses</code>', '<code>[]</code>', l("Classes the model may receive (<code>'pii'</code>, <code>'health'</code>).", "Classes que o modelo pode receber (<code>'pii'</code>, <code>'health'</code>).")],
          ['<code>forwardHeaders</code>', "<code>['authorization', 'cookie']</code>", l('Headers copied to the app call.', 'Headers copiados para a chamada ao app.')],
          ['<code>allowedOrigins</code>', '<code>[]</code>', l('Accepted <code>Origin</code> values (DNS rebinding guard); requests without <code>Origin</code> pass.', 'Valores de <code>Origin</code> aceitos (proteção contra DNS rebinding); requisição sem <code>Origin</code> passa.')],
          ['<code>name</code>, <code>version</code>, <code>instructions</code>', '<code>tupik</code>, <code>0.0.0</code>', l('Sent on <code>initialize</code> and <code>server/discover</code>.', 'Enviados no <code>initialize</code> e no <code>server/discover</code>.')],
          ['<code>cache</code>', "<code>{ ttlMs: 300000, scope: 'private' }</code>", l('How long a client may keep the tool list (version <code>2026-07-28</code>).', 'Por quanto tempo o cliente pode guardar a lista de ferramentas (versão <code>2026-07-28</code>).')],
          ['<code>toolsPageSize</code>', l('none (one page)', 'nenhum (uma página)'), l('Most tools per <code>tools/list</code> page (positive integer). A longer list returns an opaque <code>nextCursor</code> to send back as <code>params.cursor</code>; an unknown cursor is <code>-32602</code>.', 'Máximo de ferramentas por página do <code>tools/list</code> (inteiro positivo). Uma lista maior devolve um <code>nextCursor</code> opaco, que volta em <code>params.cursor</code>; cursor desconhecido dá <code>-32602</code>.')],
          ['<code>schemaConverter</code>', l('none', 'nenhum'), l('Standard Schema to JSON Schema for the tool inputs.', 'Standard Schema para JSON Schema nas entradas das ferramentas.')],
        ],
      ),
    ),
    section(
      l('Protocol', 'Protocolo'),
      p(
        'Streamable HTTP, JSON-RPC 2.0, stateless. One endpoint serves clients of <code>2026-07-28</code>, which have no handshake (<code>server/discover</code>, <code>tools/list</code>, <code>tools/call</code>), and of <code>2025-11-25</code>, <code>2025-06-18</code> and <code>2025-03-26</code> (<code>initialize</code>, <code>ping</code>, <code>tools/list</code>, <code>tools/call</code>). Notifications get 202. Batches, GET streams, sessions, subscriptions and tasks are not offered. There is no SDK dependency, so it runs on Workers.',
        'Streamable HTTP, JSON-RPC 2.0, sem sessão. O mesmo endpoint atende clientes da <code>2026-07-28</code>, que não têm handshake (<code>server/discover</code>, <code>tools/list</code>, <code>tools/call</code>), e das versões <code>2025-11-25</code>, <code>2025-06-18</code> e <code>2025-03-26</code> (<code>initialize</code>, <code>ping</code>, <code>tools/list</code>, <code>tools/call</code>). Notificações recebem 202. Lotes, streams por GET, sessões, assinaturas e tasks não são oferecidos. Não há dependência do SDK, então roda no Workers.',
      ),
      p(
        'With <code>2026-07-28</code> the <code>MCP-Protocol-Version</code>, <code>Mcp-Method</code> and <code>Mcp-Name</code> headers must agree with the body, or the request gets 400. <code>traceparent</code> and <code>tracestate</code> in <code>_meta</code> reach the route as headers, so its span joins the trace of the agent.',
        'Na <code>2026-07-28</code> os headers <code>MCP-Protocol-Version</code>, <code>Mcp-Method</code> e <code>Mcp-Name</code> precisam coincidir com o corpo, senão a requisição recebe 400. <code>traceparent</code> e <code>tracestate</code> em <code>_meta</code> chegam à rota como headers, então o span dela entra no trace do agente.',
      ),
      p(
        'A step-by-step example with a doctor, patients and appointments is in <a href="/docs/recipes/mcp/">the MCP recipe</a>.',
        'Um exemplo passo a passo com médico, pacientes e consultas está na <a href="/docs/recipes/mcp/">receita de MCP</a>.',
      ),
    ),
  ],
};

export const packagesGuides: readonly ContentGuide[] = [performanceGuide, hono, env, mcp];
