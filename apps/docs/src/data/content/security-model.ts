import { code, list, note, p, section, table, type ContentGuide } from '../guide-blocks';
import { l } from '../i18n';

/** Guia "Modelo de segurança". Conferido contra packages/core/src (access.ts, app.ts, context.ts, data-classes.ts, catalog.ts). */

const fullExample = `import { classify, createApp, createModule, defineErrors } from '@tupik/core';
import { z } from 'zod';

type User = { id: string; role: 'admin' | 'member' };

// «pii: personal data, health: sensitive data, secret: never leaves the API|pii: dado pessoal, health: dado sensível, secret: nunca sai da API»
const MedicalRecord = classify(
  z.object({ id: z.string(), patientId: z.string(), diagnosis: z.string() }),
  { patientId: 'pii', diagnosis: 'health' },
);

const errors = defineErrors({
  RECORD_LOCKED: { status: 423, title: 'Record is locked' },
});

const records = createModule('/records').get('/:id', {
  schema: { params: z.object({ id: z.string() }), response: { 200: MedicalRecord } },
  // «only the owner reads it; anyone else gets 404|só o dono lê; qualquer outro recebe 404»
  access: { owner: async (ctx) => (await db.record(ctx.params.id))?.ownerId },
  errors: [errors.RECORD_LOCKED],
  handler: async (ctx) => {
    const record = await db.record(ctx.params.id);
    if (record === undefined || record.locked) return ctx.fail('RECORD_LOCKED');
    return record; // «ownerId and locked are not declared: stripped|ownerId e locked não estão declarados: cortados»
  },
});

export const app = createApp({
  authenticate: (ctx) => sessions.user(ctx.req.headers.get('authorization')),
}).register(records);`;

const accessExample = `import { createApp, createModule } from '@tupik/core';

declare module '@tupik/core' {
  interface TupikRegister {
    principal: User; // «typed ctx.principal in every module|ctx.principal tipado em todos os módulos»
  }
}

const admin = createModule('/admin')
  .access((ctx) => ctx.principal.role === 'admin') // «module default: a policy|padrão do módulo: uma política»
  .get('/stats', { handler: () => ({ users: 42 }) })
  .delete('/cache', { access: 'authenticated', handler: () => ({ cleared: true }) }); // «the route's own rule wins|a regra da rota vence»

const feed = createModule('/feed').get('/', {
  access: { auth: 'optional' }, // «anonymous passes; ctx.principal is User | null|anônimo passa; ctx.principal é User | null»
  handler: (ctx) => ({ personalized: ctx.principal !== null }),
});

const app = createApp({ authenticate: (ctx) => findUser(ctx.req.headers.get('authorization')) })
  .register(admin)
  .register(feed);`;

const derivedExample = `import { classify, schemaDataClasses } from '@tupik/core';
import { z } from 'zod';

const User = classify(z.object({ id: z.string(), email: z.string(), passwordHash: z.string() }), {
  email: 'pii',
  passwordHash: 'secret',
});

// «the classes live on the field schemas, so derived schemas keep them|as classes ficam no schema do campo, então schemas derivados as mantêm»
const PublicUser = User.omit({ passwordHash: true });
schemaDataClasses(z.array(PublicUser)); // { pii: ['email'] }
schemaDataClasses(User.extend({ team: z.string() }).partial()); // { pii: ['email'], secret: ['passwordHash'] }

// «one field, marked directly|um campo, marcado direto»
const Contact = z.object({ name: z.string(), phone: classify(z.string(), 'pii') });`;

const principalExample = `import { createModule } from '@tupik/core';
import { rateLimit } from '@tupik/middleware';

const orders = createModule('/orders')
  // «authenticate runs here, once; access reuses the result|o authenticate roda aqui, uma vez; o access reaproveita o resultado»
  .use(rateLimit({ windowMs: 60_000, limit: 30, keyGenerator: async (ctx) => (await ctx.getPrincipal())?.id }))
  .post('/', { access: 'authenticated', handler: (ctx) => ({ by: ctx.principal.id }) });`;

export const securityModelGuide: ContentGuide = {
  slug: 'security',
  lead: l(
    'Tupik turns the rules that code written in a hurry, or by an AI, tends to forget into type errors, startup errors and CI failures. Authorization, sensitive data and error codes live in the route, not in a review checklist.',
    'O Tupik transforma as regras que código escrito com pressa, ou por uma IA, costuma esquecer em erro de tipo, erro na subida e falha no CI. Autorização, dado sensível e códigos de erro ficam na rota, não numa lista de revisão.',
  ),
  sections: [
    section(
      l('Why', 'Por quê'),
      p(
        'Most API leaks are not clever attacks. A route forgot to check who owns the record, a handler returned the whole database row, a log line printed a token. Each of these is a rule someone had to remember. In Tupik each one has a place where forgetting it shows up:',
        'A maioria dos vazamentos de API não vem de ataque sofisticado. Uma rota esqueceu de conferir de quem é o registro, um handler devolveu a linha inteira do banco, um log imprimiu um token. Cada caso é uma regra que alguém precisava lembrar. No Tupik cada uma tem um lugar onde o esquecimento aparece:',
      ),
      list(
        l('<strong>Type error:</strong> a route without <code>access</code> does not compile.', '<strong>Erro de tipo:</strong> rota sem <code>access</code> não compila.'),
        l('<strong>Startup error:</strong> <code>register</code> throws on a missing or invalid rule, and on a route that needs a principal when the app has no <code>authenticate</code>. The message says what to write.', '<strong>Erro na subida:</strong> o <code>register</code> lança erro com regra ausente ou inválida, e com rota que exige principal quando o app não tem <code>authenticate</code>. A mensagem diz o que escrever.'),
        l('<strong>Runtime guard:</strong> fields the response schema does not declare are cut, and <code>secret</code> fields never leave.', '<strong>Guarda em execução:</strong> campos que o schema de resposta não declara são cortados, e campos <code>secret</code> nunca saem.'),
        l('<strong>CI failure:</strong> <code>tupik audit</code>, <code>tupik fuzz</code>, <code>tupik-lint</code> and <code>tupik data-map --strict</code> read the same metadata.', '<strong>Falha no CI:</strong> <code>tupik audit</code>, <code>tupik fuzz</code>, <code>tupik-lint</code> e <code>tupik data-map --strict</code> leem os mesmos metadados.'),
      ),
      code(fullExample, 'records.ts'),
    ),
    section(
      l('Access rules', 'Regras de acesso'),
      p(
        'Every route declares <code>access</code>, or inherits the module default from <code>createModule(prefix, { access })</code> or <code>module.access(rule)</code>. A route rule always wins over the module default. There is no implicit public route: <code>\'public\'</code> is written by hand.',
        'Toda rota declara <code>access</code>, ou herda o padrão do módulo de <code>createModule(prefixo, { access })</code> ou <code>module.access(regra)</code>. A regra da rota sempre vence o padrão do módulo. Não existe rota pública implícita: <code>\'public\'</code> é escrito à mão.',
      ),
      table(
        l('Access rule forms', 'Formas da regra de acesso'),
        [l('Rule', 'Regra'), l('Who passes', 'Quem passa'), l('Denied with', 'Negado com')],
        [
          ["<code>'public'</code>", l('Anyone. <code>authenticate</code> does not run.', 'Qualquer um. O <code>authenticate</code> não roda.'), '-'],
          ["<code>'authenticated'</code>", l('Any principal.', 'Qualquer principal.'), '401'],
          ['<code>(ctx) =&gt; boolean | Response</code>', l('A principal for whom the policy returns <code>true</code>. A returned <code>Response</code> is sent as is.', 'Um principal para quem a política devolve <code>true</code>. Uma <code>Response</code> devolvida é enviada como está.'), '401, 403'],
          ["<code>{ auth: 'optional', check? }</code>", l('Anonymous too; <code>ctx.principal</code> may be <code>null</code>.', 'Anônimo também; <code>ctx.principal</code> pode ser <code>null</code>.'), l('403 from <code>check</code>', '403 do <code>check</code>')],
          ['<code>{ check?, owner?, ownerMismatch? }</code>', l('A principal that passes <code>check</code> and owns the record.', 'Um principal que passa no <code>check</code> e é dono do registro.'), '401, 403, 404'],
        ],
      ),
      p(
        '<code>createApp({ authenticate })</code> resolves the principal or <code>null</code>. It runs only for routes that need it, after the middleware, so a session, JWT or API key middleware can prepare it. A middleware that needs the caller earlier calls <code>await ctx.getPrincipal()</code> (see Pipeline order below). <code>ctx.principal</code> is typed by the rule: <code>null</code> on public routes, <code>User | null</code> with <code>auth: \'optional\'</code>, <code>User</code> otherwise. Declare the principal type once with <code>TupikRegister</code>, or let it be inferred from <code>authenticate</code>. A module that expects another principal type does not register.',
        '<code>createApp({ authenticate })</code> resolve o principal ou <code>null</code>. Ele só roda nas rotas que precisam, depois dos middlewares, então um middleware de sessão, JWT ou chave de API pode prepará-lo. Um middleware que precisa de quem chama antes disso usa <code>await ctx.getPrincipal()</code> (veja Ordem do pipeline abaixo). <code>ctx.principal</code> é tipado pela regra: <code>null</code> em rota pública, <code>User | null</code> com <code>auth: \'optional\'</code>, <code>User</code> nos demais casos. Declare o tipo do principal uma vez com <code>TupikRegister</code>, ou deixe inferir do <code>authenticate</code>. Um módulo que espera outro tipo de principal não registra.',
      ),
      code(accessExample, 'access.ts'),
    ),
    section(
      l('Owner and BOLA', 'Dono e BOLA'),
      p(
        'Broken Object Level Authorization (BOLA, first in the OWASP API Top 10) is a signed-in user reading someone else\'s record by changing an id in the URL. <code>access: { owner }</code> closes it at the route: <code>owner(ctx)</code> returns the owner id of the requested record, and the engine compares it with the principal id.',
        'Broken Object Level Authorization (BOLA, primeiro do OWASP API Top 10) é um usuário logado lendo o registro de outro ao trocar um id na URL. <code>access: { owner }</code> fecha isso na rota: <code>owner(ctx)</code> devolve o id do dono do registro pedido, e o engine compara com o id do principal.',
      ),
      list(
        l('<code>undefined</code> or <code>null</code> means the record does not exist: 404.', '<code>undefined</code> ou <code>null</code> significa que o registro não existe: 404.'),
        l('Another owner also answers 404 by default, so the record\'s existence is not revealed. <code>ownerMismatch: 403</code> changes that.', 'Outro dono também responde 404 por padrão, então a existência do registro não é revelada. <code>ownerMismatch: 403</code> muda isso.'),
        l('The principal id is <code>principal.id</code>, or the principal itself when it is a string or number. <code>createApp({ principalId })</code> picks another field.', 'O id do principal é <code>principal.id</code>, ou o próprio principal quando é string ou número. <code>createApp({ principalId })</code> escolhe outro campo.'),
        l('<code>owner</code> with <code>auth: \'optional\'</code> throws at declaration: an owner implies a signed-in user.', '<code>owner</code> com <code>auth: \'optional\'</code> lança erro na declaração: dono implica usuário logado.'),
      ),
      note(
        '<code>generateAccessTests</code> turns every <code>owner</code> route into the test "user B reads A\'s record and gets 403 or 404". See <a href="/docs/security-testing/">Authorization tests and fuzzing</a>.',
        'O <code>generateAccessTests</code> transforma cada rota com <code>owner</code> no teste "o usuário B lê o registro de A e recebe 403 ou 404". Veja <a href="/docs/security-testing/">Testes de autorização e fuzz</a>.',
      ),
    ),
    section(
      l('Data classes and response shaping', 'Classes de dado e corte da resposta'),
      p(
        '<code>classify(schema, { email: \'pii\', diagnosis: \'health\', passwordHash: \'secret\' })</code> records how sensitive each field is and returns the same schema. Paths use dots and see through arrays (<code>\'contacts.phone\'</code>). The class is stored on the schema of the field, not on the object, so every schema built from it keeps it: <code>z.array(User)</code>, <code>.extend()</code>, <code>.pick()</code>, <code>.omit()</code>, <code>.partial()</code>, <code>.optional()</code>, nesting, unions, intersections and pipes, in Zod 4 and Valibot. A <code>User</code> schema used by many routes is classified once.',
        '<code>classify(schema, { email: \'pii\', diagnosis: \'health\', passwordHash: \'secret\' })</code> registra a sensibilidade de cada campo e devolve o mesmo schema. Caminhos usam ponto e atravessam arrays (<code>\'contacts.phone\'</code>). A classe fica no schema do campo, não no objeto, então todo schema construído a partir dele a mantém: <code>z.array(User)</code>, <code>.extend()</code>, <code>.pick()</code>, <code>.omit()</code>, <code>.partial()</code>, <code>.optional()</code>, aninhamento, uniões, interseções e pipes, no Zod 4 e no Valibot. Um schema <code>User</code> usado por várias rotas é classificado uma vez.',
      ),
      code(derivedExample, 'user.ts'),
      list(
        l('<code>classify(fieldSchema, \'pii\')</code> marks one field directly, inside the object literal.', '<code>classify(schemaDoCampo, \'pii\')</code> marca um campo direto, dentro do objeto.'),
        l('A JSON Schema node may say <code>\'x-data-class\': \'pii\'</code>, also behind a local <code>$ref</code>.', 'Um nó de JSON Schema pode dizer <code>\'x-data-class\': \'pii\'</code>, inclusive atrás de um <code>$ref</code> local.'),
        l('A field schema instance shared by two fields carries its class in both: it fails closed.', 'Uma instância de schema de campo usada por dois campos leva a classe aos dois: falha fechada.'),
        l('Limit: a path inside an opaque schema the walker cannot reach (a custom Standard Schema without Zod, Valibot or JSON Schema structure) stays on that schema object only. A schema derived from it does not see the class; classify the derived schema again or mark the field itself.', 'Limite: um caminho dentro de um schema opaco que o percurso não alcança (um Standard Schema próprio sem estrutura de Zod, Valibot ou JSON Schema) fica preso a esse objeto de schema. Um schema derivado dele não vê a classe; classifique o derivado de novo ou marque o próprio campo.'),
      ),
      table(
        l('Response modes', 'Modos de resposta'),
        [l('createApp({ response })', 'createApp({ response })'), l('What happens to a JSON result', 'O que acontece com um resultado JSON')],
        [
          ["<code>'strip'</code>", l('Default. Fields the response schema does not declare are dropped, when its field list is known.', 'Padrão. Campos que o schema de resposta não declara saem, quando a lista de campos é conhecida.')],
          ["<code>'validate'</code>", l('Also runs the schema and sends its output. A mismatch is a server error, not a leak.', 'Também roda o schema e envia a saída dele. Divergência vira erro do servidor, não vazamento.')],
          ["<code>'off'</code>", l('Sends the value as is.', 'Envia o valor como está.')],
        ],
      ),
      list(
        l('<code>secret</code> fields are removed in every mode, with a warning in the log. With <code>createApp({ dev: true })</code> the request fails instead, so the mistake is seen early.', 'Campos <code>secret</code> saem em todos os modos, com um aviso no log. Com <code>createApp({ dev: true })</code> a requisição falha, para o erro aparecer cedo.'),
        l('The field list comes from the schema\'s JSON Schema (own, Standard JSON Schema or <code>schemaConverter</code>). Without one, list it: <code>classify(schema, classes, { fields: [\'id\', \'name\'] })</code>.', 'A lista de campos vem do JSON Schema do schema (próprio, Standard JSON Schema ou <code>schemaConverter</code>). Sem ele, liste: <code>classify(schema, classes, { fields: [\'id\', \'name\'] })</code>.'),
        l('The classes reach the OpenAPI document as <code>x-data-class</code>, the <code>tracing</code> attributes, the MCP server (which drops <code>pii</code> and <code>health</code> by default), <code>tupik audit</code> and the data map. The logger and error reporter redact by key name (<code>authorization</code>, <code>cookie</code>, <code>password</code>, <code>token</code> and more).', 'As classes chegam ao documento OpenAPI como <code>x-data-class</code>, aos atributos do <code>tracing</code>, ao servidor MCP (que tira <code>pii</code> e <code>health</code> por padrão), ao <code>tupik audit</code> e ao mapa de dados. O logger e o relator de erros redigem pelo nome da chave (<code>authorization</code>, <code>cookie</code>, <code>password</code>, <code>token</code> e outras).'),
      ),
    ),
    section(
      l('Error catalog', 'Catálogo de erros'),
      p(
        '<code>defineErrors({ CODE: { status, title, type? } })</code> declares each code once, with a 4xx or 5xx status. A route lists the codes it may raise in <code>errors: [...]</code>, and <code>ctx.fail(code, detail?)</code> only accepts those codes. The answer is RFC 9457 <code>application/problem+json</code> with a <code>code</code> member. A code missing from the route list becomes a 500 with a message that says which line to add.',
        '<code>defineErrors({ CODIGO: { status, title, type? } })</code> declara cada código uma vez, com status 4xx ou 5xx. A rota lista os códigos que pode lançar em <code>errors: [...]</code>, e <code>ctx.fail(codigo, detalhe?)</code> só aceita esses códigos. A resposta é RFC 9457 <code>application/problem+json</code> com o membro <code>code</code>. Um código fora da lista da rota vira 500 com uma mensagem que diz qual linha acrescentar.',
      ),
      p(
        'The access rule adds <code>UNAUTHORIZED</code>, <code>FORBIDDEN</code> and <code>NOT_FOUND</code>. The OpenAPI document gets one problem response per status with the <code>code</code> enum, and on the typed client a <code>kind: \'problem\'</code> result types <code>error.code</code> as the union of the route\'s codes.',
        'A regra de acesso acrescenta <code>UNAUTHORIZED</code>, <code>FORBIDDEN</code> e <code>NOT_FOUND</code>. O documento OpenAPI ganha uma resposta problem por status com o enum de <code>code</code>, e no cliente tipado um resultado <code>kind: \'problem\'</code> tipa <code>error.code</code> como a união dos códigos da rota.',
      ),
    ),
    section(
      l('Pipeline order', 'Ordem do pipeline'),
      p(
        'A matched request goes through these steps. <code>onRequest</code> and <code>preHandler</code> hooks may return a <code>Response</code> to stop early.',
        'Uma requisição com rota passa por estes passos. Hooks <code>onRequest</code> e <code>preHandler</code> podem devolver uma <code>Response</code> para parar antes.',
      ),
      list(
        l('App <code>onRequest</code>, then module <code>onRequest</code>.', '<code>onRequest</code> do app, depois do módulo.'),
        l('Body parse (413 above <code>bodyLimit</code>) and schema validation (400).', 'Leitura do corpo (413 acima do <code>bodyLimit</code>) e validação do schema (400).'),
        l('App <code>preHandler</code>, then module <code>preHandler</code>.', '<code>preHandler</code> do app, depois do módulo.'),
        l('App middleware (<code>app.use</code>), then module middleware.', 'Middlewares do app (<code>app.use</code>), depois os do módulo.'),
        l('Access: <code>authenticate</code> (401, or the result a middleware already got from <code>ctx.getPrincipal()</code>), <code>check</code> (403), <code>owner</code> (404 or <code>ownerMismatch</code>).', 'Acesso: <code>authenticate</code> (401, ou o resultado que um middleware já pegou com <code>ctx.getPrincipal()</code>), <code>check</code> (403), <code>owner</code> (404 ou <code>ownerMismatch</code>).'),
        l('Handler, then response shaping of its JSON result.', 'Handler, depois o corte da resposta do resultado JSON.'),
        l('Module <code>onSend</code>, then app <code>onSend</code>.', '<code>onSend</code> do módulo, depois do app.'),
      ),
      p(
        'Access runs last so CORS, logging and rate limit middleware see its 401 and 403, and a session middleware can feed <code>authenticate</code>. The price: an invalid body gets its 400 before the 401. A thrown error goes to the module <code>onError</code>, then the app <code>onError</code>; <code>ctx.fail</code> and <code>HttpError</code> skip them. Unmatched requests run the app hooks and middleware too, then end in 405 with <code>Allow</code>, 204 for <code>OPTIONS</code>, or 404.',
        'O acesso roda por último para que os middlewares de CORS, log e rate limit vejam o 401 e o 403, e para que um middleware de sessão alimente o <code>authenticate</code>. O preço: um corpo inválido recebe o 400 antes do 401. Um erro lançado vai ao <code>onError</code> do módulo, depois ao do app; <code>ctx.fail</code> e <code>HttpError</code> pulam os dois. Requisição sem rota também roda os hooks e middlewares do app e termina em 405 com <code>Allow</code>, 204 para <code>OPTIONS</code>, ou 404.',
      ),
      p(
        'A middleware that must key on the caller before <code>access</code> (rate limit or idempotency per user, tenant membership) calls <code>await ctx.getPrincipal()</code>. It runs <code>authenticate</code> on demand, once per request, and caches the result; <code>access</code> reuses it and still runs after the middleware, with the same 401, 403 and 404. It resolves the principal or <code>null</code> and does not set <code>ctx.principal</code>.',
        'Um middleware que precisa separar por quem chama antes do <code>access</code> (rate limit ou idempotência por usuário, vínculo com o tenant) usa <code>await ctx.getPrincipal()</code>. Ele roda o <code>authenticate</code> sob demanda, uma vez por requisição, e guarda o resultado; o <code>access</code> reaproveita e continua rodando depois dos middlewares, com o mesmo 401, 403 e 404. Ele resolve o principal ou <code>null</code> e não preenche o <code>ctx.principal</code>.',
      ),
      code(principalExample, 'orders.ts'),
    ),
    section(
      l('Checks in CI', 'Conferência no CI'),
      table(
        l('Security tools', 'Ferramentas de segurança'),
        [l('Tool', 'Ferramenta'), l('What it proves', 'O que prova')],
        [
          ['<a href="/docs/audit/"><code>tupik audit</code></a>', l('Public routes with personal data, writes without rate limit, <code>:id</code> routes without owner, contract changes in access and data.', 'Rota pública com dado pessoal, escrita sem rate limit, rota <code>:id</code> sem dono, mudança de contrato em acesso e dados.')],
          ['<a href="/docs/security-testing/"><code>generateAccessTests</code>, <code>tupik fuzz</code></a>', l('Anonymous gets 401, another user gets 403 or 404, hostile input causes no 5xx and leaks no <code>secret</code> or <code>health</code> field.', 'Anônimo recebe 401, outro usuário recebe 403 ou 404, entrada hostil não causa 5xx nem vaza campo <code>secret</code> ou <code>health</code>.')],
          ['<a href="/docs/lint/"><code>tupik-lint</code></a>', l('Handler code: lookups by id without owner, raw rows, request data in logs, hardcoded secrets.', 'Código do handler: consulta por id sem dono, linha crua, dado da requisição no log, segredo no código.')],
          ['<a href="/docs/data-map/"><code>tupik data-map</code></a>', l('Which route receives and returns personal data, with purpose and legal basis (LGPD and GDPR), plus export and erase routes for the data subject.', 'Que rota recebe e devolve dado pessoal, com finalidade e base legal (LGPD e GDPR), mais as rotas de exportar e apagar do titular.')],
        ],
      ),
    ),
  ],
};
