import { code, list, note, p, section, table, type ContentGuide } from '../guide-blocks';
import { l } from '../i18n';
import fullExample from '../snippets/full-example.fragment.ts?raw';
import accessExample from '../snippets/access-example.fragment.ts?raw';
import derivedExample from '../snippets/derived-example.ts?raw';
import accessFirstExample from '../snippets/access-first.fragment.ts?raw';
import principalExample from '../snippets/principal-example.ts?raw';

/** Guia "Modelo de segurança". Conferido contra packages/core/src (access.ts, app.ts, context.ts, data-classes.ts, catalog.ts). */

export const securityModelGuide: ContentGuide = {
  slug: 'security',
  lead: l(
    'Tupik turns the rules that code written in a hurry, or by an AI, tends to forget into type errors, startup errors and CI failures. Authorization, sensitive data and error codes live in the route, not in a review checklist.',
    'O Tupik transforma as regras que código escrito com pressa, ou por uma IA, costuma esquecer em erros de tipo, erros na inicialização e falhas no CI. Autorização, dado sensível e códigos de erro ficam na rota, não numa lista de revisão.',
  ),
  sections: [
    section(
      l('Why', 'Por quê'),
      p(
        'Most API leaks are not clever attacks. A route forgot to check who owns the record, a handler returned the whole database row, a log line printed a token. Each of these is a rule someone had to remember. In Tupik each one has a place where forgetting it shows up:',
        'A maioria dos vazamentos de API não vem de ataques sofisticados. Uma rota esqueceu de conferir de quem é o registro, um handler devolveu a linha inteira do banco, um log imprimiu um token. Em cada caso, alguém precisava lembrar uma regra. No Tupik, cada uma tem um lugar onde o esquecimento aparece:',
      ),
      list(
        l('<strong>Type error:</strong> a route without <code>access</code> does not compile.', '<strong>Erro de tipo:</strong> uma rota sem <code>access</code> não compila.'),
        l('<strong>Startup error:</strong> <code>register</code> throws on a missing or invalid rule, and on a route that needs a principal when the app has no <code>authenticate</code>. The message says what to write.', '<strong>Erro na inicialização:</strong> o <code>register</code> lança erro quando falta uma regra ou ela é inválida, e quando uma rota exige principal e o app não tem <code>authenticate</code>. A mensagem diz o que escrever.'),
        l('<strong>Runtime guard:</strong> fields the response schema does not declare and <code>secret</code> fields are cut from what a handler returns.', '<strong>Guarda em tempo de execução:</strong> os campos que o schema de resposta não declara e os campos <code>secret</code> são removidos do que o handler devolve.'),
        l('<strong>CI failure:</strong> <code>tupik audit</code>, <code>tupik fuzz</code>, <code>tupik-lint</code> and <code>tupik data-map --strict</code> read the same metadata.', '<strong>Falha no CI:</strong> <code>tupik audit</code>, <code>tupik fuzz</code>, <code>tupik-lint</code> e <code>tupik data-map --strict</code> leem os mesmos metadados.'),
      ),
      code(fullExample, 'records.ts'),
    ),
    section(
      l('Access rules', 'Regras de acesso'),
      p(
        'Every route declares <code>access</code>, or inherits the module default from <code>createModule(prefix, { access })</code> or <code>module.access(rule)</code>. A route rule always wins over the module default. There is no implicit public route: <code>\'public\'</code> is written by hand.',
        'Toda rota declara <code>access</code>, ou herda o padrão do módulo de <code>createModule(prefix, { access })</code> ou <code>module.access(rule)</code>. A regra da rota sempre vence o padrão do módulo. Não há rota pública implícita: é preciso escrever <code>\'public\'</code> à mão.',
      ),
      table(
        l('Access rule forms', 'Formas da regra de acesso'),
        [l('Rule', 'Regra'), l('Who passes', 'Quem passa'), l('Denied with', 'Negado com')],
        [
          ["<code>'public'</code>", l('Anyone. <code>authenticate</code> does not run.', 'Qualquer um. O <code>authenticate</code> não roda.'), '-'],
          ["<code>\'authenticated\'</code>", l('Any principal.', 'Qualquer principal.'), '401'],
          ['<code>(ctx) =&gt; boolean | Response</code>', l('A principal for whom the policy returns <code>true</code>. A returned <code>Response</code> is sent as is.', 'Um principal para quem a política devolve <code>true</code>. Uma <code>Response</code> devolvida é enviada como está.'), '401, 403'],
          ["<code>{ auth: 'optional', check? }</code>", l('Anonymous too; <code>ctx.principal</code> may be <code>null</code>.', 'Anônimo também; <code>ctx.principal</code> pode ser <code>null</code>.'), l('403 from <code>check</code>', '403 do <code>check</code>')],
          ['<code>{ check?, owner?, ownerMismatch? }</code>', l('A principal that passes <code>check</code> and owns the record.', 'Um principal que passa no <code>check</code> e é dono do registro.'), '401, 403, 404'],
        ],
      ),
      p(
        '<code>createApp({ authenticate })</code> resolves the principal or <code>null</code>. It runs only for routes that need it, after the middleware, so a session, JWT or API key middleware can prepare it. A middleware that needs the caller earlier calls <code>await ctx.getPrincipal()</code> (see Pipeline order below). <code>ctx.principal</code> is typed by the rule: <code>null</code> on public routes, <code>User | null</code> with <code>auth: \'optional\'</code>, <code>User</code> otherwise. Declare the principal type once with <code>TupikRegister</code>, or let it be inferred from <code>authenticate</code>. A module that expects another principal type does not register.',
        '<code>createApp({ authenticate })</code> resolve o principal ou <code>null</code>. Ele só roda nas rotas que precisam, depois dos middlewares, então um middleware de sessão, JWT ou chave de API pode prepará-lo. Um middleware que precisa de quem chama antes disso usa <code>await ctx.getPrincipal()</code> (veja Ordem do pipeline abaixo). <code>ctx.principal</code> é tipado pela regra: <code>null</code> em rota pública, <code>User | null</code> com <code>auth: \'optional\'</code>, <code>User</code> nos demais casos. Declare o tipo do principal uma vez com <code>TupikRegister</code>, ou deixe que seja inferido do <code>authenticate</code>. Um módulo que espera outro tipo de principal não registra.',
      ),
      code(accessExample, 'access.ts'),
    ),
    section(
      l('Owner and BOLA', 'Dono e BOLA'),
      p(
        'Broken Object Level Authorization (BOLA, first in the OWASP API Top 10) is a signed-in user reading someone else\'s record by changing an id in the URL. <code>access: { owner }</code> closes it at the route: <code>owner(ctx)</code> returns the owner id of the requested record, and the engine compares it with the principal id.',
        'Broken Object Level Authorization (BOLA, o primeiro item do OWASP API Top 10) acontece quando um usuário autenticado lê o registro de outra pessoa trocando um id na URL. <code>access: { owner }</code> fecha isso na rota. A função <code>owner(ctx)</code> devolve o id do dono do registro consultado, e o engine compara esse id com o do principal.',
      ),
      list(
        l('<code>undefined</code> or <code>null</code> means the record does not exist: 404.', '<code>undefined</code> ou <code>null</code> significa que o registro não existe: 404.'),
        l('Another owner also answers 404 by default, so the record\'s existence is not revealed. <code>ownerMismatch: 403</code> changes that.', 'Outro dono também recebe 404 por padrão, para que a existência do registro não seja revelada. A opção <code>ownerMismatch: 403</code> muda isso.'),
        l('The principal id is <code>principal.id</code>, or the principal itself when it is a string or number. <code>createApp({ principalId })</code> picks another field.', 'O id do principal é <code>principal.id</code>, ou o próprio principal quando é string ou número. <code>createApp({ principalId })</code> escolhe outro campo.'),
        l('<code>owner</code> with <code>auth: \'optional\'</code> throws at declaration: an owner implies a signed-in user.', '<code>owner</code> com <code>auth: \'optional\'</code> lança erro já na declaração: um dono implica um usuário autenticado.'),
      ),
      note(
        '<code>generateAccessTests</code> turns every <code>owner</code> route into the test "user B reads A\'s record and gets 403 or 404". See <a href="/docs/security-testing/">Authorization tests and fuzzing</a>.',
        'O <code>generateAccessTests</code> gera, para cada rota com <code>owner</code>, o teste "o usuário B lê o registro de A e recebe 403 ou 404". Veja <a href="/docs/security-testing/">Testes de autorização e fuzz</a>.',
      ),
    ),
    section(
      l('Data classes and response shaping', 'Classes de dado e corte da resposta'),
      p(
        '<code>classify(schema, { email: \'pii\', diagnosis: \'health\', passwordHash: \'secret\' })</code> records how sensitive each field is and returns the same schema. Paths use dots and see through arrays (<code>\'contacts.phone\'</code>). The class is stored on the schema of the field, not on the object, so every schema built from it keeps it: <code>z.array(User)</code>, <code>.extend()</code>, <code>.pick()</code>, <code>.omit()</code>, <code>.partial()</code>, <code>.optional()</code>, nesting, unions, intersections and pipes, in Zod 4 and Valibot. With the builders of <code>@tupik/schema/builders</code> the field marks itself (<code>s.string().pii()</code>, <code>s.string().secret()</code>, or <code>classify(s.string(), \'health\')</code>) and an array, a spread of <code>User.entries</code>, nesting and unions keep the class. A <code>User</code> schema used by many routes is classified once.',
        '<code>classify(schema, { email: \'pii\', diagnosis: \'health\', passwordHash: \'secret\' })</code> registra a sensibilidade de cada campo e devolve o mesmo schema. Caminhos usam ponto e atravessam arrays (<code>\'contacts.phone\'</code>). A classe fica no schema do campo, não no objeto. Por isso, todo schema construído a partir dele a mantém: <code>z.array(User)</code>, <code>.extend()</code>, <code>.pick()</code>, <code>.omit()</code>, <code>.partial()</code>, <code>.optional()</code>, aninhamento, uniões, interseções e pipes, no Zod 4 e no Valibot. Com os builders do <code>@tupik/schema/builders</code>, o próprio campo se marca (<code>s.string().pii()</code>, <code>s.string().secret()</code>, ou <code>classify(s.string(), \'health\')</code>). Um array, um spread de <code>User.entries</code>, aninhamento e uniões também mantêm a classe. Um schema <code>User</code> usado por várias rotas é classificado uma vez.',
      ),
      code(derivedExample, 'user.ts'),
      list(
        l('<code>classify(fieldSchema, \'pii\')</code> marks one field directly, inside the object literal.', '<code>classify(fieldSchema, \'pii\')</code> marca um único campo diretamente, dentro do literal do objeto.'),
        l('A JSON Schema node may say <code>\'x-data-class\': \'pii\'</code>, also behind a local <code>$ref</code>.', 'Um nó de JSON Schema pode dizer <code>\'x-data-class\': \'pii\'</code>, inclusive atrás de um <code>$ref</code> local.'),
        l('A field schema instance shared by two fields carries its class in both: it fails closed.', 'Uma instância de schema de campo usada em dois campos leva a classe para os dois: o resultado é falha fechada.'),
        l('Limit: a path inside an opaque schema the walker cannot reach (a custom Standard Schema without the structure of the builders, Zod, Valibot or JSON Schema) stays on that schema object only. A schema derived from it does not see the class; classify the derived schema again or mark the field itself.', 'Limite: um caminho dentro de um schema opaco, que o percurso não alcança (um Standard Schema próprio sem a estrutura dos builders, do Zod, do Valibot ou de JSON Schema), vale só para esse objeto de schema. Um schema derivado dele não enxerga a classe. Classifique o derivado de novo ou marque o próprio campo.'),
      ),
      table(
        l('Response modes', 'Modos de resposta'),
        [l('createApp({ response })', 'createApp({ response })'), l('What happens to a JSON result', 'O que acontece com um resultado JSON')],
        [
          ["<code>'strip'</code>", l('Default. Fields the response schema does not declare are dropped, when its field list is known.', 'Padrão. Campos que o schema de resposta não declara saem, quando a lista de campos é conhecida.')],
          ["<code>'validate'</code>", l('Also runs the schema and sends its output. A mismatch is a server error, not a leak.', 'Também roda o schema e envia a saída dele. A divergência é tratada como erro do servidor, e não como vazamento.')],
          ["<code>'off'</code>", l('Sends the value as is.', 'Envia o valor como está.')],
        ],
      ),
      table(
        l('Where the cut applies', 'Onde o corte vale'),
        [l('The handler', 'O handler'), l('Undeclared fields', 'Campos não declarados'), l('<code>secret</code> fields', 'Campos <code>secret</code>')],
        [
          [l('Returns an object or calls <code>ctx.json</code>, status with a schema', 'Devolve um objeto ou chama <code>ctx.json</code>, status com schema'), l('Cut', 'Cortados'), l('Removed', 'Removidos')],
          [l('The same, status without a schema', 'O mesmo, status sem schema'), l('Sent', 'Enviados'), l('Removed', 'Removidos')],
          [l('Builds the response: <code>new Response</code>, <code>Response.json</code>, <code>ctx.text</code>, <code>ctx.html</code>, <code>ctx.stream</code>, a returned string, <code>HttpError</code> <code>details</code>', 'Monta a resposta: <code>new Response</code>, <code>Response.json</code>, <code>ctx.text</code>, <code>ctx.html</code>, <code>ctx.stream</code>, uma string devolvida, <code>details</code> do <code>HttpError</code>'), l('Sent', 'Enviados'), l('<strong>Sent</strong>', '<strong>Enviados</strong>')],
        ],
      ),
      p(
        'In a hand-built response, pick the fields yourself; <code>tupik-lint</code> warns about a database row in most of these forms. <code>pii</code> and <code>health</code> cut nothing: a declared field with one of these classes goes to whoever passes <code>access</code>.',
        'Numa resposta montada à mão, escolha os campos você mesmo. O <code>tupik-lint</code> avisa sobre uma linha do banco na maioria dessas formas. <code>pii</code> e <code>health</code> não cortam nada: um campo declarado com uma dessas classes chega a quem passar no <code>access</code>.',
      ),
      list(
        l('<code>secret</code> fields are removed in every mode, with a warning in the log. With <code>createApp({ dev: true })</code> the request fails instead, so the mistake is seen early.', 'Campos <code>secret</code> saem em todos os modos, com um aviso no log. Com <code>createApp({ dev: true })</code>, a requisição falha, para que o erro apareça cedo.'),
        l('The field list comes from the schema\'s JSON Schema (own, Standard JSON Schema or <code>schemaConverter</code>). Without one, list it: <code>classify(schema, classes, { fields: [\'id\', \'name\'] })</code>.', 'A lista de campos vem do JSON Schema do schema (próprio, Standard JSON Schema ou <code>schemaConverter</code>). Sem ele, liste os campos: <code>classify(schema, classes, { fields: [\'id\', \'name\'] })</code>.'),
        l('The classes reach the OpenAPI document as <code>x-data-class</code>, the <code>tracing</code> attributes, the MCP server (which drops <code>pii</code> and <code>health</code> by default), <code>tupik audit</code> and the data map. The logger and error reporter redact by key name (<code>authorization</code>, <code>cookie</code>, <code>password</code>, <code>token</code> and more).', 'As classes chegam ao documento OpenAPI como <code>x-data-class</code>, aos atributos do <code>tracing</code>, ao servidor MCP (que remove <code>pii</code> e <code>health</code> por padrão), ao <code>tupik audit</code> e ao mapa de dados. O logger e o relator de erros mascaram os valores pelo nome da chave (<code>authorization</code>, <code>cookie</code>, <code>password</code>, <code>token</code> e outras).'),
      ),
    ),
    section(
      l('Error catalog', 'Catálogo de erros'),
      p(
        '<code>defineErrors({ CODE: { status, title, type? } })</code> declares each code once, with a 4xx or 5xx status. A route lists the codes it may raise in <code>errors: [...]</code>, and <code>ctx.fail(code, detail?)</code> only accepts those codes. The answer is RFC 9457 <code>application/problem+json</code> with a <code>code</code> member. A code missing from the route list becomes a 500 with a message that says which line to add.',
        '<code>defineErrors({ CODE: { status, title, type? } })</code> declara cada código uma vez, com status 4xx ou 5xx. A rota lista os códigos que pode lançar em <code>errors: [...]</code>, e <code>ctx.fail(code, detail?)</code> só aceita esses códigos. A resposta segue a RFC 9457, em <code>application/problem+json</code>, com o membro <code>code</code>. Um código fora da lista da rota vira 500, com uma mensagem que indica qual linha acrescentar.',
      ),
      p(
        'The access rule adds <code>UNAUTHORIZED</code>, <code>FORBIDDEN</code> and <code>NOT_FOUND</code>. The OpenAPI document gets one problem response per status with the <code>code</code> enum, and on the typed client a <code>kind: \'problem\'</code> result types <code>error.code</code> as the union of the route\'s codes.',
        'A regra de acesso acrescenta <code>UNAUTHORIZED</code>, <code>FORBIDDEN</code> e <code>NOT_FOUND</code>. O documento OpenAPI ganha uma resposta problem por status com o enum de <code>code</code>, e, no cliente tipado, um resultado com <code>kind: \'problem\'</code> tipa <code>error.code</code> como a união dos códigos da rota.',
      ),
    ),
    section(
      l('One error format', 'Um só formato de erro'),
      p(
        'Every engine error has a <code>code</code>. Validation (<code>VALIDATION_ERROR</code>), <code>access</code> and <code>ctx.fail</code> answer <code>application/problem+json</code>; an unknown route, 405, 413, 415, invalid JSON, <code>HttpError</code> and 500 answer <code>{ code, message }</code>. <code>createApp({ errorFormat: \'problem\' })</code> uses <code>application/problem+json</code> for all of them, and for the Node and uWS drivers, <code>rateLimit</code>, <code>jwt</code> and <code>csrf</code>. The default does not change in 1.x.',
        'Todo erro do engine tem um <code>code</code>. Validação (<code>VALIDATION_ERROR</code>), <code>access</code> e <code>ctx.fail</code> respondem <code>application/problem+json</code>; rota desconhecida, 405, 413, 415, JSON inválido, <code>HttpError</code> e 500 respondem <code>{ code, message }</code>. Com <code>createApp({ errorFormat: \'problem\' })</code>, todos esses erros usam <code>application/problem+json</code>, inclusive os erros dos drivers Node e uWS e os de <code>rateLimit</code>, <code>jwt</code> e <code>csrf</code>. O padrão não muda na 1.x.',
      ),
      p(
        'When existing clients expect another shape, <code>createApp({ onRefusal })</code> answers what validation (400) and <code>access</code> (401, 403, 404) refuse. It receives an <code>HttpError</code> with <code>status</code>, <code>code</code>, <code>message</code> and, for validation, the issues in <code>details</code>. Returning nothing keeps the standard problem, and a hook that throws is logged while the request stays refused. Middleware still sees the status after <code>await next()</code>. The context headers go along, but not <code>set-cookie</code>: the hook sets it on its own response when it has to be sent.',
        'Quando os clientes que já existem esperam outro formato, <code>createApp({ onRefusal })</code> responde o que a validação (400) e o <code>access</code> (401, 403, 404) recusam. O hook recebe um <code>HttpError</code> com <code>status</code>, <code>code</code>, <code>message</code> e, na validação, a lista de problemas em <code>details</code>. Sem retorno, vale o problem padrão; se o hook lançar um erro, ele vai para o log e a requisição continua recusada. Os middlewares continuam vendo o status depois do <code>await next()</code>. Os headers do contexto vão junto, menos o <code>set-cookie</code>: quando ele precisa sair, o hook o coloca na própria resposta.',
      ),
    ),
    section(
      l('Pipeline order', 'Ordem do pipeline'),
      p(
        'A matched request goes through these steps. <code>onRequest</code> and <code>preHandler</code> hooks may return a <code>Response</code> to stop early.',
        'Uma requisição que casa com uma rota passa por estes passos. Os hooks <code>onRequest</code> e <code>preHandler</code> podem devolver uma <code>Response</code> para encerrar antes.',
      ),
      list(
        l('App <code>onRequest</code>, then module <code>onRequest</code>.', '<code>onRequest</code> do app, depois do módulo.'),
        l('Body parse (413 above the <code>bodyLimit</code> of the route or, without one, of the app) and schema validation (400).', 'Leitura do corpo (413 acima do <code>bodyLimit</code> da rota ou, sem ele, do app) e validação do schema (400).'),
        l('App <code>preHandler</code>, then module <code>preHandler</code>.', '<code>preHandler</code> do app, depois do módulo.'),
        l('App middleware (<code>app.use</code>), then module middleware.', 'Middlewares do app (<code>app.use</code>), depois os do módulo.'),
        l('Access: <code>authenticate</code> (401, or the result a middleware already got from <code>ctx.getPrincipal()</code>), <code>check</code> (403), <code>owner</code> (404 or <code>ownerMismatch</code>).', 'Acesso: <code>authenticate</code> (401, ou o resultado que um middleware já obteve com <code>ctx.getPrincipal()</code>), <code>check</code> (403), <code>owner</code> (404 ou <code>ownerMismatch</code>).'),
        l('Handler, then response shaping of its JSON result.', 'Handler, depois o corte da resposta do resultado JSON.'),
        l('Module <code>onSend</code>, then app <code>onSend</code>.', '<code>onSend</code> do módulo, depois do app.'),
      ),
      p(
        'A request refused at the body or validation step runs no middleware: its 400, 413 or 415 has no CORS header, no log line and no rate limit hit. <code>createApp({ middlewareFirst: true })</code> runs the app middleware right after <code>onRequest</code>, so those answers pass through it. There <code>ctx.query</code> is still raw and <code>ctx.body</code> is not read yet. It is off by default because the order is part of the contract.',
        'Uma requisição recusada na leitura do corpo ou na validação não roda nenhum middleware: o 400, 413 ou 415 sai sem cabeçalho CORS, sem linha de log e sem contar no rate limit. Com <code>createApp({ middlewareFirst: true })</code> os middlewares do app rodam logo depois do <code>onRequest</code>, e essas respostas passam por eles. Nesse modo, o <code>ctx.query</code> ainda é o valor bruto e o <code>ctx.body</code> ainda não foi lido. A opção vem desligada por padrão, porque a ordem faz parte do contrato.',
      ),
      p(
        'Access runs last so CORS, logging and rate limit middleware see its 401 and 403, and a session middleware can feed <code>authenticate</code>. The price: an invalid body gets its 400 before the 401. <code>createApp({ accessFirst: true })</code> answers the 401 before the body is read and validated, on every route that needs a principal (<code>\'authenticated\'</code>, a policy, or an object rule without <code>auth: \'optional\'</code>), while a rule with <code>auth: \'optional\'</code> keeps the default order; it implies <code>middlewareFirst</code>, <code>check</code> and <code>owner</code> stay after validation, and a session middleware that feeds <code>authenticate</code> has to be registered in the app, not in a module. A thrown error goes to the module <code>onError</code>, then the app <code>onError</code>; <code>ctx.fail</code>, <code>HttpError</code> and refusals skip them. The hooks always get an <code>Error</code>: a thrown string or object arrives in <code>error.cause</code>. Unmatched requests run the app hooks and middleware too, then end in 405 with <code>Allow</code>, 204 for <code>OPTIONS</code>, or 404.',
        'O acesso roda por último para que os middlewares de CORS, log e rate limit vejam o 401 e o 403, e para que um middleware de sessão alimente o <code>authenticate</code>. O custo: um corpo inválido recebe o 400 antes do 401. Com <code>createApp({ accessFirst: true })</code> o 401 sai antes da leitura e da validação do corpo em toda rota que exige um principal (<code>\'authenticated\'</code>, uma policy ou uma regra em objeto sem <code>auth: \'optional\'</code>), e uma regra com <code>auth: \'optional\'</code> mantém a ordem padrão; a opção liga o <code>middlewareFirst</code>, o <code>check</code> e o <code>owner</code> continuam depois da validação, e o middleware de sessão que alimenta o <code>authenticate</code> precisa ser registrado no app, não em um módulo. Um erro lançado vai ao <code>onError</code> do módulo, depois ao do app; <code>ctx.fail</code>, <code>HttpError</code> e as recusas pulam os dois. Os hooks sempre recebem um <code>Error</code>: quando o lançado é uma string ou um objeto, ele chega em <code>error.cause</code>. Uma requisição sem rota também passa pelos hooks e middlewares do app, e depois termina em 405 com <code>Allow</code>, em 204 para <code>OPTIONS</code> ou em 404.',
      ),
      code(accessFirstExample, 'app.ts'),
      p(
        'A middleware that must key on the caller before <code>access</code> (rate limit or idempotency per user, tenant membership) calls <code>await ctx.getPrincipal()</code>. It runs <code>authenticate</code> on demand, once per request, and caches the result; <code>access</code> reuses it and still runs after the middleware, with the same 401, 403 and 404. It resolves the principal or <code>null</code> and does not set <code>ctx.principal</code>.',
        'Um middleware que precisa saber quem chama antes do <code>access</code> (rate limit ou idempotência por usuário, pertencimento a um tenant) usa <code>await ctx.getPrincipal()</code>. Essa chamada executa o <code>authenticate</code> sob demanda, uma vez por requisição, e guarda o resultado; o <code>access</code> reaproveita esse resultado e ainda roda depois dos middlewares, com os mesmos 401, 403 e 404. A chamada devolve o principal ou <code>null</code> e não preenche o <code>ctx.principal</code>.',
      ),
      code(principalExample, 'orders.ts'),
    ),
    section(
      l('Checks in CI', 'Conferência no CI'),
      p(
        'The generated tests and the audit read the rules a route declares. Change <code>owner</code> to <code>\'public\'</code> and the tests of that rule are gone too, so the suite stays green. <code>tupik contract check --fail-on-weakening</code> compares the rules with a baseline and fails when one got weaker. What no tool here sees is whether a rule was right in the first place: an <code>owner</code> function that returns the wrong id, or a list without its filter.',
        'Os testes gerados e a auditoria leem as regras que a rota declara. Troque <code>owner</code> por <code>\'public\'</code> e os testes dessa regra somem junto, e a suíte continua verde. O <code>tupik contract check --fail-on-weakening</code> compara as regras com um baseline e falha quando uma enfraqueceu. Nenhuma dessas ferramentas verifica se a regra estava certa desde o início: uma função <code>owner</code> que devolve o id errado, ou uma lista sem o filtro.',
      ),
      table(
        l('Security tools', 'Ferramentas de segurança'),
        [l('Tool', 'Ferramenta'), l('What it checks', 'O que confere')],
        [
          ['<a href="/docs/audit/"><code>tupik audit</code></a>', l('Public routes with personal data, writes without rate limit, <code>:id</code> routes without owner, contract changes in access and data.', 'Rota pública com dado pessoal, escrita sem rate limit, rota <code>:id</code> sem dono, e mudanças de contrato em acesso e dados.')],
          ['<a href="/docs/audit/"><code>tupik contract check</code></a>', l('Against a baseline: changes that break clients, and protections that got weaker.', 'Contra um baseline: mudanças que quebram clientes e proteções que enfraqueceram.')],
          ['<a href="/docs/audit/"><code>tupik scan</code></a>', l('The audit plus <code>tupik-lint</code> (security preset), data map and contract baseline in one gate, with a unified JSON or SARIF report.', 'A auditoria, o <code>tupik-lint</code> (preset security), o mapa de dados e o baseline de contrato, num só gate, com relatório unificado em JSON ou SARIF.')],
          ['<a href="/docs/security-testing/"><code>generateAccessTests</code>, <code>tupik fuzz</code></a>', l('Anonymous gets 401, another user gets 403 or 404, hostile input causes no 5xx and leaks no <code>secret</code> or <code>health</code> field.', 'Anônimo recebe 401, outro usuário recebe 403 ou 404, entrada hostil não causa 5xx nem vaza campo <code>secret</code> ou <code>health</code>.')],
          ['<a href="/docs/lint/"><code>tupik-lint</code></a>', l('Handler code: injection (SQL, shell, HTML), requests and files steered by the client, lookups by id without owner, raw rows, request data in logs, hardcoded secrets.', 'Código do handler: injeção (SQL, shell, HTML), requisição e arquivo controlados pelo cliente, consulta por id sem checar o dono, linha bruta do banco, dado da requisição escrito no log, segredo fixo no código.')],
          ['<a href="/docs/data-map/"><code>tupik data-map</code></a>', l('Which route receives and returns personal data, with purpose and legal basis (LGPD and GDPR), plus export and erase routes for the data subject.', 'Quais rotas recebem e devolvem dado pessoal, com finalidade e base legal (LGPD e GDPR), e as rotas de exportar e apagar os dados do titular.')],
        ],
      ),
    ),
  ],
};
