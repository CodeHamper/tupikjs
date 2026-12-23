import { code, list, note, p, section, table, type ContentGuide } from '../guide-blocks';
import { l } from '../i18n';
import { MEASURED, commitLink } from '../tupik-measurements';
import auditCli from '../snippets/audit-cli.txt?raw';
import openapiCode from '../snippets/openapi-code.fragment.ts?raw';
import testsCode from '../snippets/tests-code.fragment.ts?raw';
import acceptCode from '../snippets/accept-code.ts?raw';
import fuzzCli from '../snippets/fuzz-cli.txt?raw';
import dataMapCli from '../snippets/data-map-cli.txt?raw';
import scanCli from '../snippets/scan-cli.txt?raw';
import dataMapConfig from '../snippets/data-map-config.txt?raw';
import subjectCode from '../snippets/subject-code.fragment.ts?raw';

/**
 * Guias de auditoria, testes de autorização/fuzz e mapa de dados. Conferidos contra
 * packages/openapi/src (audit.ts, tupik-cli.ts, data-map.ts, subject-requests.ts) e
 * packages/testing/src (access-tests.ts, routes.ts, contract.ts, fuzz/*). As saídas sobre
 * contract/app.mjs foram geradas com a versão e o commit de data/tupik-measurements.ts.
 */

const auditGuide: ContentGuide = {
  slug: 'audit',
  lead: l(
    'Every route carries metadata: who may call it (access), which fields are personal data (classify), which errors it raises (errors) and what its middleware guarantees (tags). @tupik/openapi turns it into documentation and a CI gate.',
    'Toda rota carrega metadados: quem pode chamar (access), quais campos são dado pessoal (classify), que erros pode lançar (errors) e o que o middleware garante (tags). O @tupik/openapi gera a documentação e um gate de CI a partir disso.',
  ),
  sections: [
    section(
      l('OpenAPI from the metadata', 'OpenAPI a partir dos metadados'),
      code(openapiCode, 'openapi.ts'),
      list(
        l('<code>security</code>: <code>[]</code> on public routes, the scheme when a principal is required, <code>[{}, { bearer: [] }]</code> for <code>auth: \'optional\'</code>.', '<code>security</code>: <code>[]</code> em rota pública, o esquema quando exige principal, <code>[{}, { bearer: [] }]</code> com <code>auth: \'optional\'</code>.'),
        l('<code>x-access</code> with the access kind: <code>public</code>, <code>authenticated</code>, <code>policy</code> or <code>owner</code>.', '<code>x-access</code> com o tipo de acesso: <code>public</code>, <code>authenticated</code>, <code>policy</code> ou <code>owner</code>.'),
        l('<code>x-data-class</code> on every field classified with <code>classify</code>, also in derived schemas (<code>s.array(User)</code>, a spread of <code>User.entries</code>, nesting; <code>z.array(User)</code> and <code>.pick()</code> with Zod), since the class lives on the field schema.', '<code>x-data-class</code> em todo campo classificado com <code>classify</code>, inclusive em schemas derivados (<code>s.array(User)</code>, um spread de <code>User.entries</code>, aninhamento; <code>z.array(User)</code> e <code>.pick()</code> com Zod), porque a classe fica no schema do campo.'),
        l('One <code>application/problem+json</code> response per status with the <code>code</code> enum: declared errors plus <code>UNAUTHORIZED</code>, <code>FORBIDDEN</code> and <code>NOT_FOUND</code> from the access rule.', 'Uma resposta <code>application/problem+json</code> por status com o enum de <code>code</code>: erros declarados mais <code>UNAUTHORIZED</code>, <code>FORBIDDEN</code> e <code>NOT_FOUND</code> da regra de acesso.'),
      ),
    ),
    section(
      l('The audit', 'A auditoria'),
      p(
        'The module must export the app as <code>default</code> or <code>app</code>. Pass it with a path (<code>./dist/app.js</code>), not a bare name.',
        'O módulo precisa exportar o app como <code>default</code> ou <code>app</code>. Passe um caminho (<code>./dist/app.js</code>), e não um nome solto.',
      ),
      code(auditCli, 'terminal'),
      table(
        l('Audit rules', 'Regras da auditoria'),
        [l('Rule', 'Regra'), l('Severity', 'Gravidade'), l('Finds', 'Acha')],
        [
          ['<code>public-sensitive-data</code>', 'error', l('A public route receives or returns <code>pii</code> or <code>health</code>.', 'Rota pública que recebe ou devolve <code>pii</code> ou <code>health</code>.')],
          ['<code>sensitive-data-in-query</code>', 'error', l('A route receives <code>pii</code> or <code>health</code> in the query string (URLs, logs and browser history).', 'Rota que recebe <code>pii</code> ou <code>health</code> na query string (URLs, logs e histórico do navegador).')],
          ['<code>sensitive-data</code>', 'warning', l('Any other route with <code>pii</code> or <code>health</code>: record purpose and legal basis.', 'Outra rota com <code>pii</code> ou <code>health</code>: registre a finalidade e a base legal.')],
          ['<code>public-write</code>', 'warning', l('A public POST, PUT, PATCH or DELETE changes state without a principal.', 'POST, PUT, PATCH ou DELETE público que altera estado sem principal.')],
          ['<code>write-without-rate-limit</code>', 'warning', l('POST, PUT, PATCH or DELETE without a middleware tagged <code>\'rate-limited\'</code>.', 'POST, PUT, PATCH ou DELETE sem middleware marcado <code>\'rate-limited\'</code>.')],
          ['<code>id-without-owner</code>', 'warning', l('A <code>:id</code>, <code>:somethingId</code> or <code>:something_id</code> route without <code>owner</code> or a policy (BOLA risk).', 'Rota com <code>:id</code>, <code>:algoId</code> ou <code>:algo_id</code> sem <code>owner</code> ou política (risco de BOLA).')],
          ['<code>idempotency-without-principal</code>', 'warning', l('<code>idempotency()</code> without a <code>principal</code> on an authenticated route: callers that send the same key share a response. A note on a public route.', '<code>idempotency()</code> sem <code>principal</code> em rota autenticada: chamadores que enviam a mesma chave compartilham uma resposta. Em rota pública, aparece como nota.')],
          ['<code>response-not-shaped</code>', 'warning', l('A declared status whose schema has no field list, so the undeclared fields are sent as is. A route with no response schema at all is a note.', 'Um status declarado cujo schema não tem lista de campos, então os campos não declarados seguem como estão. Uma rota sem schema de resposta aparece como nota.')],
          ['<code>public-route</code>', 'note', l('The route is public.', 'A rota é pública.')],
          ['<code>breaking-change</code>', 'error', l('Contract change against <code>--baseline</code> that breaks clients.', 'Mudança de contrato, em relação ao <code>--baseline</code>, que quebra clientes.')],
          ['<code>contract-warning</code>', 'warning', l('Contract change reviewers should notice: access, required fields, new sensitive output.', 'Mudança de contrato que a revisão deve ver: acesso, campo obrigatório, nova saída sensível.')],
          ['<code>security-weakened</code>', 'warning', l('A protection the <code>--baseline</code> had is weaker or gone: access rule, data class, request schema, response shaping, rate limit. <code>--fail-on-weakening</code> makes it fail the run.', 'Uma proteção presente no <code>--baseline</code> ficou mais fraca ou sumiu: regra de acesso, classe de dado, schema da requisição, corte da resposta, rate limit. <code>--fail-on-weakening</code> faz a execução falhar.')],
        ],
      ),
      p(
        '<code>rateLimit</code> from <code>@tupik/middleware</code> tags itself <code>\'rate-limited\'</code>. For your own limiter use <code>withTags(middleware, \'rate-limited\')</code>, or change the tag with <code>--rate-limit-tag</code>. <code>--disable rule,...</code> turns rules off. <code>--fail-on</code> takes <code>error</code> (default), <code>warning</code>, <code>note</code> or <code>none</code>. Formats: <code>text</code>, <code>json</code>, <code>sarif</code>; the SARIF file uploads to GitHub code scanning.',
        'O <code>rateLimit</code> do <code>@tupik/middleware</code> leva a marca <code>\'rate-limited\'</code>. Para um limitador seu, use <code>withTags(middleware, \'rate-limited\')</code>, ou troque a marca com <code>--rate-limit-tag</code>. <code>--disable rule,...</code> desliga regras. <code>--fail-on</code> aceita <code>error</code> (padrão), <code>warning</code>, <code>note</code> ou <code>none</code>. Formatos: <code>text</code>, <code>json</code>, <code>sarif</code>; o arquivo SARIF é enviado ao code scanning do GitHub.',
      ),
      p(
        'Some findings are right on purpose: a sign-up route is public and receives an e-mail. Accept that one finding on that route with <code>acceptAudit(rule, reason)</code> in <code>tags</code>, instead of turning the rule off for the whole app with <code>--disable</code>.',
        'Alguns achados estão certos de propósito: a rota de cadastro é pública e recebe um e-mail. Aceite aquele achado naquela rota com <code>acceptAudit(rule, reason)</code> em <code>tags</code>, em vez de desligar a regra no app inteiro com <code>--disable</code>.',
      ),
      code(acceptCode, 'auth.ts'),
      list(
        l('The finding stays in the report as a <code>note</code> with <code>accepted</code> set to the reason, so it no longer fails <code>--fail-on warning</code> or <code>error</code>.', 'O achado fica no relatório como <code>note</code> com <code>accepted</code> preenchido com o motivo, então não falha mais com <code>--fail-on warning</code> ou <code>error</code>.'),
        l('The text report prints <code>accepted: &lt;reason&gt;</code>; SARIF marks the result as suppressed in source with the reason as justification.', 'O relatório em texto imprime <code>accepted: &lt;reason&gt;</code>; o SARIF marca o resultado como suprimido no código, com o motivo como justificativa.'),
        l('The reason is mandatory: <code>acceptAudit</code> throws on an empty one, and an acceptance tag without a reason is ignored, with a message in the finding saying so.', 'O motivo é obrigatório: <code>acceptAudit</code> lança erro com motivo vazio, e uma marca de aceite sem motivo é ignorada, e o achado traz uma mensagem dizendo isso.'),
      ),
      p(
        'For <code>pii</code> and <code>health</code> findings, scope the acceptance: <code>acceptAudit(rule, reason, { classes, fields })</code> covers only those data classes and field paths. When the route later gains a field outside the scope, the finding reopens at its original severity and names the field. Without a scope the acceptance also covers fields added later, so it is the riskier form.',
        'Para achados de <code>pii</code> e <code>health</code>, limite o aceite: <code>acceptAudit(rule, reason, { classes, fields })</code> cobre só essas classes de dado e esses caminhos de campo. Se a rota ganhar, depois, um campo fora do escopo, o achado volta com a gravidade original e aponta o campo. Sem escopo, o aceite também cobre campos adicionados depois, por isso é a forma mais arriscada.',
      ),
      p(
        '<code>tupik contract snapshot|check</code> (also the <code>tupik-contract</code> bin) records access, auth level, data classes, declared error codes and, for each schema, fields, required fields, types and enum values. "This route stopped requiring login" or "this route now returns the diagnosis" shows up in review.',
        'O <code>tupik contract snapshot|check</code> (e o bin <code>tupik-contract</code>) grava acesso, nível de auth, classes de dado, códigos de erro declarados e, para cada schema, campos, campos obrigatórios, tipos e valores de enum. "Esta rota deixou de exigir login" ou "esta rota passou a devolver o diagnóstico" aparece na revisão.',
      ),
      p(
        'Opening a route breaks no client, so <code>--fail-on-breaking</code> lets it pass. <code>contract check</code> therefore prints a <code>WEAKENED</code> line for each protection that is weaker than in the baseline, and <code>--fail-on-weakening</code> (also on <code>audit</code> and <code>scan</code>, with <code>--baseline</code>) turns them into exit code 1. Without the flag the exit code does not change.',
        'Abrir uma rota não quebra nenhum cliente, então <code>--fail-on-breaking</code> deixa passar. Por isso o <code>contract check</code> imprime uma linha <code>WEAKENED</code> para cada proteção mais fraca que a do baseline, e <code>--fail-on-weakening</code> (também em <code>audit</code> e <code>scan</code>, com <code>--baseline</code>) as transforma em exit code 1. Sem a flag, o exit code não muda.',
      ),
      list(
        l('A removed route, a removed field and a stricter rule are not reported.', 'Rota removida, campo removido e regra mais rígida não são apontados.'),
        l('Accept an intended change by writing the baseline again in the same pull request: its diff is what the reviewer approves.', 'Aceite uma mudança intencional gravando o baseline de novo no mesmo pull request: o diff dele é o que a revisão aprova.'),
        l('Older baselines work without migration; facts they do not record are not compared.', 'Baselines antigos funcionam sem migração; o que eles não gravam não é comparado.'),
      ),
      note(
        `Measured with Tupik ${MEASURED.version} (commit ${commitLink}) on ${MEASURED.date} over the repository fixture <code>contract/app.mjs</code>: <code>12 routes: 0 errors, 11 warnings, 20 notes</code>. The warnings are <code>public-write</code> and <code>id-without-owner</code> on the user routes, and <code>response-not-shaped</code> on the three responses whose schema has no field list.`,
        `Medido com o Tupik ${MEASURED.version} (commit ${commitLink}) em ${MEASURED.date} sobre a fixture do repositório <code>contract/app.mjs</code>: <code>12 routes: 0 errors, 11 warnings, 20 notes</code>. Os avisos são <code>public-write</code> e <code>id-without-owner</code> nas rotas de usuários, e <code>response-not-shaped</code> nas três respostas cujo schema não tem lista de campos.`,
      ),
    ),
    section(
      l('One scan for CI', 'Um scan para o CI'),
      p(
        '<code>tupik scan &lt;module&gt;</code> runs the audit, <code>tupik-lint</code> with the <code>security</code> preset (target <code>.</code> by default, <code>--preset</code>, <code>--target</code> and <code>--lint-config</code> adjust it) and, with <code>--data-map-config &lt;file&gt;</code>, the strict data map check in one command. <code>--baseline &lt;contract.json&gt;</code> adds the contract diff to the audit. Output is <code>text</code>, a versioned <code>json</code> report with normalized findings or a combined <code>sarif</code> log with a run per tool; <code>--fail-on error|warning|note|none</code> (default <code>error</code>) controls exit code 1. A missing or failed linter is an error (exit 3), never a clean scan.',
        'O <code>tupik scan &lt;module&gt;</code> roda a auditoria, o <code>tupik-lint</code> com o preset <code>security</code> (alvo <code>.</code> por padrão, ajustável com <code>--preset</code>, <code>--target</code> e <code>--lint-config</code>) e, com <code>--data-map-config &lt;file&gt;</code>, a checagem estrita do mapa de dados em um comando. <code>--baseline &lt;contract.json&gt;</code> inclui a comparação de contrato na auditoria. A saída é <code>text</code>, um relatório <code>json</code> versionado com achados normalizados ou um <code>sarif</code> combinado com um run por ferramenta; <code>--fail-on error|warning|note|none</code> (padrão <code>error</code>) controla o exit code 1. Um linter ausente ou com falha conta como erro (exit 3), nunca como scan limpo.',
      ),
      code(scanCli, 'terminal'),
    ),
  ],
};

const testingGuide: ContentGuide = {
  slug: 'security-testing',
  lead: l(
    'The access rules become tests, and hostile input shows whether anything leaks. Both run in-process through app.fetch, with no server.',
    'As regras de acesso viram testes, e entradas hostis mostram se algum dado vaza. Ambos rodam no próprio processo, via app.fetch, sem servidor.',
  ),
  sections: [
    section(
      l('Generated access tests', 'Testes de acesso gerados'),
      code(testsCode, 'security.test.ts'),
      p(
        '<code>generateAccessTests</code> creates "rejects an anonymous request (401)" for every route that needs a principal. For <code>owner</code> routes it adds "serves the owner" and "hides the owner\'s record from another principal" (403 or 404). A fixture names a valid request and, for routes with params, a record owned by <code>principals.owner</code>. A case without its fixture comes back with <code>skip</code> saying which one is missing.',
        'O <code>generateAccessTests</code> cria "rejeita requisição anônima (401)" para toda rota que exige principal. Nas rotas com <code>owner</code>, acrescenta "atende o dono" e "esconde o registro do dono de outro principal" (403 ou 404). Uma fixture descreve uma requisição válida e, nas rotas com params, um registro do <code>principals.owner</code>. O caso sem fixture volta com <code>skip</code> dizendo qual falta.',
      ),
      p(
        '<code>principals.anonymous</code> is optional. Without it the anonymous case sends nothing, so an app with <a href="/docs/middleware/csrf/"><code>csrf</code></a> answers 403 on writes before <code>access</code> gives its 401, and the test fails. Give it what a visitor without a session still carries (an anonymous CSRF cookie and header): <code>generateAccessTests</code>, <code>fuzz</code> and <code>tupik-fuzz --principals</code> (<code>{ owner, other, anonymous? }</code> in the JSON file) send it and still expect the 401. A principal\'s values win over a fixture\'s.',
        'O <code>principals.anonymous</code> é opcional. Sem ele o caso anônimo não envia nada, então um app com <a href="/docs/middleware/csrf/"><code>csrf</code></a> responde 403 nas escritas antes de o <code>access</code> dar o 401, e o teste falha. Passe o que um visitante sem sessão ainda leva (cookie e header CSRF anônimos): <code>generateAccessTests</code>, <code>fuzz</code> e <code>tupik-fuzz --principals</code> (<code>{ owner, other, anonymous? }</code> no arquivo JSON) enviam isso e continuam esperando o 401. Os valores do principal vencem os da fixture.',
      ),
      p(
        '<code>expectProblem(response, { status?, type? })</code> takes a <code>Response</code> or the <code>InjectResponse</code> of <code>createTestApp</code>, so a problem from <code>t.post(...)</code> is checked without wrapping it.',
        'O <code>expectProblem(response, { status?, type? })</code> aceita uma <code>Response</code> ou a <code>InjectResponse</code> do <code>createTestApp</code>, então um problem de <code>t.post(...)</code> é conferido sem embrulhar.',
      ),
    ),
    section(
      l('Page forms', 'Formulários de página'),
      p(
        'A page of <a href="/docs/pages/"><code>@tupik/pages</code></a> takes its form as a POST to its own URL. <code>submitForm</code> builds that request as a browser does, and two assertions cover the two answers a form has: the redirect of a handled post and the page rendered again for a rejected one.',
        'Uma página do <a href="/docs/pages/"><code>@tupik/pages</code></a> recebe o formulário como um POST na própria URL. O <code>submitForm</code> monta essa requisição como o navegador faz, e duas asserções cobrem as duas respostas possíveis de um formulário: o redirecionamento de um envio aceito e a página renderizada de novo quando ele é rejeitado.',
      ),
      code(
        `import { createTestApp, expectFormErrors, expectRedirect } from '@tupik/testing';

const t = createTestApp(app);

// «Handled: 303 to the page, or wherever handle redirects.|Aceito: 303 para a página, ou para onde o handle redirecionar.»
const saved = await t.submitForm('/signup', { email: 'ana@example.com', password: 'correct horse', terms: true });
const location = expectRedirect(saved, { location: '/welcome' });

// «Rejected: 422 and the page again, with the messages and the submitted values.|Rejeitado: 422 e a página de novo, com as mensagens e os valores enviados.»
const rejected = await t.submitForm('/signup', { email: 'taken@example.com', password: 'correct horse' });
await expectFormErrors(rejected, { errors: { email: 'This e-mail is already registered' }, values: { email: 'taken@example.com' } });

// «A named action of the page is ?action=<name>.|Uma action nomeada da página é ?action=<nome>.»
await t.submitForm('/settings', { name: 'Ana' }, { action: 'rename', cookies: { session: 'abc' } });`,
        'signup.test.ts',
      ),
      list(
        l(
          'Fields are posted urlencoded: <code>true</code> is a checked box, <code>false</code> posts nothing, a list repeats the name. A <code>Blob</code> or <code>multipart: true</code> posts <code>multipart/form-data</code>.',
          'Os campos vão urlencoded: <code>true</code> é caixa marcada, <code>false</code> não envia nada, uma lista repete o nome. Um <code>Blob</code> ou <code>multipart: true</code> envia <code>multipart/form-data</code>.',
        ),
        l(
          'The request carries <code>accept: text/html</code> and the <code>origin</code> of the test app. Pass <code>headers: { origin: \'https://evil.example\' }</code> to check that the page answers 403 to a form posted from another site.',
          'A requisição leva <code>accept: text/html</code> e o <code>origin</code> do app de teste. Passe <code>headers: { origin: \'https://evil.example\' }</code> para conferir que a página responde 403 a um formulário enviado de outro site.',
        ),
        l(
          '<code>expectRedirect</code> expects 303 unless <code>status</code> says otherwise and returns the <code>location</code>, ready for the next <code>t.get</code>.',
          'O <code>expectRedirect</code> espera 303, a não ser que <code>status</code> diga outra coisa, e devolve o <code>location</code>, pronto para o próximo <code>t.get</code>.',
        ),
        l(
          '<code>expectFormErrors</code> expects 422 unless <code>status</code> says otherwise. In the page it looks for each message in the text a visitor reads and for each value in the <code>&lt;input&gt;</code> or <code>&lt;textarea&gt;</code> of that name; the page decides its markup, so the field a message sits next to is not checked.',
          'O <code>expectFormErrors</code> espera 422, a não ser que <code>status</code> diga outra coisa. Na página ele procura cada mensagem no texto que o visitante lê e cada valor no <code>&lt;input&gt;</code> ou <code>&lt;textarea&gt;</code> daquele nome; a página decide a marcação, então o campo ao lado da mensagem não é conferido.',
        ),
        l(
          'When the form takes callers the page would refuse, the rejection is the JSON <code>{ code: \'INVALID_FORM\', errors }</code>: the messages are then compared field by field.',
          'Quando o formulário aceita quem a página recusaria, a rejeição é o JSON <code>{ code: \'INVALID_FORM\', errors }</code>: aí as mensagens são comparadas campo a campo.',
        ),
      ),
    ),
    section(
      l('Fuzzing', 'Fuzz'),
      code(fuzzCli, 'terminal'),
      p(
        'Inputs come from the JSON Schema of each route, with generic inputs when there is none. Body shape and prototype pollution attacks always run; the rest is sampled from the seed (<code>runs</code>, default 30 per route). Same seed, same inputs.',
        'As entradas vêm do JSON Schema de cada rota; sem ele, usam-se entradas genéricas. Ataques de formato do corpo e de poluição de protótipo sempre rodam; o resto é sorteado a partir da seed (<code>runs</code>, padrão 30 por rota). A mesma seed gera as mesmas entradas.',
      ),
      list(
        l('Wrong types, huge strings, extreme numbers, giant arrays, deep nesting.', 'Tipos errados, strings enormes, números extremos, arrays gigantes, aninhamento profundo.'),
        l('<code>__proto__</code> and <code>constructor.prototype</code> payloads in the body and the query.', 'Payloads <code>__proto__</code> e <code>constructor.prototype</code> no corpo e na query.'),
        l('Extra fields such as <code>isAdmin</code>, <code>role</code> and <code>ownerId</code>.', 'Campos a mais como <code>isAdmin</code>, <code>role</code> e <code>ownerId</code>.'),
        l('Hostile unicode: NUL, lone surrogates, right-to-left override, zero-width characters.', 'Unicode hostil: NUL, surrogate solto, inversão direita-esquerda, caracteres de largura zero.'),
        l('Path traversal ids and ids of other principals (<code>foreignIds</code>).', 'Ids com path traversal e ids de outros principals (<code>foreignIds</code>).'),
      ),
      p(
        'A case fails on a 5xx, a thrown error, a <code>secret</code> field in any response, a <code>health</code> field sent to anyone but the owner, a success on someone else\'s record, or a value planted on <code>Object.prototype</code>. The fuzzer never throws for a finding: read <code>report.failures</code>.',
        'Um caso falha com 5xx, erro lançado, campo <code>secret</code> em qualquer resposta, campo <code>health</code> para quem não é o dono, sucesso sobre o registro de outro, ou valor plantado em <code>Object.prototype</code>. O fuzz não lança erro quando encontra uma falha: leia <code>report.failures</code>.',
      ),
      p(
        'Each failure comes with <code>minimal</code>, the smallest input found that fails the same way, and a token. <code>tupik fuzz ./dist/app.js --replay tf1_...</code>, with the same principals and fixtures, sends only that request. The token has no headers or cookies.',
        'Cada falha vem com <code>minimal</code>, a menor entrada encontrada que falha do mesmo jeito, e um token. <code>tupik fuzz ./dist/app.js --replay tf1_...</code>, com os mesmos principals e fixtures, envia só aquela requisição. O token não leva headers nem cookies.',
      ),
      note(
        `Measured with Tupik ${MEASURED.version} (commit ${commitLink}) on ${MEASURED.date} over <code>contract/app.mjs</code>: <code>320 cases on 12 routes (seed 1): 0 failures</code>.`,
        `Medido com o Tupik ${MEASURED.version} (commit ${commitLink}) em ${MEASURED.date} sobre <code>contract/app.mjs</code>: <code>320 cases on 12 routes (seed 1): 0 failures</code>.`,
      ),
    ),
  ],
};

const dataMapGuide: ContentGuide = {
  slug: 'data-map',
  lead: l(
    'Which route receives and returns which personal data, generated from the code. It feeds the LGPD and GDPR records and fails CI while a route has no legal basis.',
    'O mapa mostra quais rotas recebem e devolvem cada dado pessoal. Ele é gerado a partir do código, alimenta os registros da LGPD e do GDPR e falha no CI enquanto uma rota não tiver base legal.',
  ),
  sections: [
    section(
      l('Generate the map', 'Gerar o mapa'),
      code(dataMapCli, 'terminal'),
      p(
        'The map lists, per route, the <code>pii</code>, <code>health</code> and <code>secret</code> fields it receives (<code>body.email</code>) and returns (<code>201: email</code>). With <code>--out</code> it writes a Markdown file and a JSON file side by side. Purpose, legal basis, retention and notes come from an optional config the team writes:',
        'O mapa lista, por rota, os campos <code>pii</code>, <code>health</code> e <code>secret</code> que ela recebe (<code>body.email</code>) e devolve (<code>201: email</code>). Com <code>--out</code>, ele grava um Markdown e um JSON lado a lado. Finalidade, base legal, retenção e observações vêm de um arquivo opcional que a equipe escreve:',
      ),
      code(dataMapConfig, 'privacy.json'),
      p(
        '<code>defaults</code> apply to every route and each key of <code>routes</code> is <code>METHOD /path</code>, with <code>purpose</code>, <code>legalBasis</code>, <code>retention</code> and <code>notes</code>. <code>--strict</code> exits with 1 while a route with classified data lacks purpose or legal basis.',
        '<code>defaults</code> vale para todas as rotas e cada chave de <code>routes</code> é <code>METHOD /path</code>, com <code>purpose</code>, <code>legalBasis</code>, <code>retention</code> e <code>notes</code>. O <code>--strict</code> sai com código 1 enquanto uma rota com dado classificado não tiver finalidade ou base legal.',
      ),
    ),
    section(
      l('Data subject requests', 'Pedidos do titular'),
      code(subjectCode, 'privacy.ts'),
      list(
        l('<code>GET /privacy/export</code> answers <code>{ subjectId, exportedAt, data }</code> with <code>cache-control: no-store</code>.', '<code>GET /privacy/export</code> responde <code>{ subjectId, exportedAt, data }</code> com <code>cache-control: no-store</code>.'),
        l('<code>DELETE /privacy/data</code> runs <code>erase</code> and answers 202.', '<code>DELETE /privacy/data</code> roda o <code>erase</code> e responde 202.'),
        l('Both require a principal: <code>access</code> defaults to <code>\'authenticated\'</code> and <code>\'public\'</code> throws.', 'As duas exigem principal: o <code>access</code> padrão é <code>\'authenticated\'</code> e <code>\'public\'</code> lança erro.'),
        l('The subject is the principal id. For a DPO route such as <code>/admin/subjects/:subjectId</code>, pass <code>subjectId: (ctx) =&gt; ...</code>. <code>prefix</code> changes <code>/privacy</code>.', 'O titular é o id do principal. Para uma rota do encarregado, como <code>/admin/subjects/:subjectId</code>, passe <code>subjectId: (ctx) =&gt; ...</code>. O <code>prefix</code> troca o <code>/privacy</code>.'),
        l('The data map lists both routes.', 'O mapa de dados lista as duas rotas.'),
      ),
    ),
  ],
};

export const securityToolGuides: readonly ContentGuide[] = [auditGuide, testingGuide, dataMapGuide];
