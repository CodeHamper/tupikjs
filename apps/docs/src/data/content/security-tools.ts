import { code, list, note, p, section, table, type ContentGuide } from '../guide-blocks';
import { l } from '../i18n';

/**
 * Guias de auditoria, testes de autorização/fuzz e mapa de dados. Conferidos contra
 * packages/openapi/src (audit.ts, tupik-cli.ts, data-map.ts, subject-requests.ts) e
 * packages/testing/src (access-tests.ts, routes.ts, contract.ts, fuzz/*). Saídas medidas em 2026-12-01 sobre contract/app.mjs.
 */

const auditCli = `npx tupik audit ./dist/app.js                       # «text, fails on errors|texto, falha em erro»
npx tupik audit ./dist/app.js --format sarif --out audit.sarif --fail-on warning
npx tupik audit ./dist/app.js --baseline contract.json`;

const openapiCode = `import { generateOpenApiDocument } from '@tupik/openapi';

const document = generateOpenApiDocument(app, {
  info: { title: 'Clinic API', version: '1.0.0' },
  securitySchemes: { bearer: { type: 'http', scheme: 'bearer' } },
});`;

const testsCode = `import { fuzz, generateAccessTests } from '@tupik/testing';

const principals = {
  owner: { headers: { authorization: 'Bearer ana' } },
  other: { headers: { authorization: 'Bearer bia' } },
  // «optional: what a request without a principal still carries (an anonymous CSRF pair)|opcional: o que um pedido sem principal ainda leva (um par CSRF anônimo)»
  anonymous: { headers: { 'x-csrf-token': anonCsrf }, cookies: { '__Host-tupik_csrf': anonCsrf } },
};
const fixtures = {
  'GET /notes/:id': { params: { id: 'note-of-ana' } }, // «a record owned by principals.owner|um registro do principals.owner»
  'POST /notes': { body: { title: 'x' } },
};

for (const c of generateAccessTests(app, { principals, fixtures })) (c.skip ? it.skip : it)(c.name, c.run);

it('survives hostile input', async () => {
  const report = await fuzz(app, { principals, fixtures, foreignIds: ['note-of-bia'], seed: 1 });
  expect(report.failures).toEqual([]);
});`;

const acceptCode = `import { classify, createModule } from '@tupik/core';
import { acceptAudit } from '@tupik/openapi';
import { z } from 'zod';

const SignUp = classify(z.object({ email: z.string(), password: z.string() }), { email: 'pii', password: 'secret' });

createModule('/auth').post('/sign-up', {
  access: 'public',
  schema: { body: SignUp },
  // «the reason is mandatory and shows up in every report|o motivo é obrigatório e aparece em todo relatório»
  tags: [acceptAudit('public-sensitive-data', 'sign-up receives the e-mail before there is a user')],
  handler: () => ({ ok: true }),
});`;

const fuzzCli = `npx tupik fuzz ./dist/app.js --principals principals.json --fixtures fixtures.json --seed 1
# «same as tupik-fuzz from @tupik/testing|o mesmo que tupik-fuzz do @tupik/testing»`;

const dataMapCli = `npx tupik data-map ./dist/app.js --config privacy.json --out docs/data-map.md   # «writes .md and .json|grava .md e .json»
npx tupik data-map ./dist/app.js --strict   # «fails while a route lacks purpose or legal basis|falha enquanto faltar finalidade ou base legal»`;

const dataMapConfig = `{
  "defaults": { "retention": "5 years after the contract ends" },
  "routes": {
    "POST /users": { "purpose": "Sign-up", "legalBasis": "LGPD art. 7, V (contract)" }
  }
}`;

const subjectCode = `import { defineSubjectRequests } from '@tupik/openapi';

app.register(
  defineSubjectRequests({
    export: (subjectId) => db.exportUser(subjectId), // GET /privacy/export
    erase: (subjectId) => db.eraseUser(subjectId), // DELETE /privacy/data (202)
  }),
);`;

const auditGuide: ContentGuide = {
  slug: 'audit',
  lead: l(
    'Every route carries metadata: who may call it (access), which fields are personal data (classify), which errors it raises (errors) and what its middleware guarantees (tags). @tupik/openapi turns it into documentation and a CI gate.',
    'Toda rota carrega metadados: quem pode chamar (access), quais campos são dado pessoal (classify), que erros levanta (errors) e o que o middleware garante (tags). O @tupik/openapi transforma isso em documentação e trava de CI.',
  ),
  sections: [
    section(
      l('OpenAPI from the metadata', 'OpenAPI a partir dos metadados'),
      code(openapiCode, 'openapi.ts'),
      list(
        l('<code>security</code>: <code>[]</code> on public routes, the scheme when a principal is required, <code>[{}, { bearer: [] }]</code> for <code>auth: \'optional\'</code>.', '<code>security</code>: <code>[]</code> em rota pública, o esquema quando exige principal, <code>[{}, { bearer: [] }]</code> com <code>auth: \'optional\'</code>.'),
        l('<code>x-access</code> with the access kind: <code>public</code>, <code>authenticated</code>, <code>policy</code> or <code>owner</code>.', '<code>x-access</code> com o tipo de acesso: <code>public</code>, <code>authenticated</code>, <code>policy</code> ou <code>owner</code>.'),
        l('<code>x-data-class</code> on every field classified with <code>classify</code>, also in derived schemas (<code>z.array(User)</code>, <code>.pick()</code>, nesting), since the class lives on the field schema.', '<code>x-data-class</code> em todo campo classificado com <code>classify</code>, inclusive em schemas derivados (<code>z.array(User)</code>, <code>.pick()</code>, aninhamento), porque a classe fica no schema do campo.'),
        l('One <code>application/problem+json</code> response per status with the <code>code</code> enum: declared errors plus <code>UNAUTHORIZED</code>, <code>FORBIDDEN</code> and <code>NOT_FOUND</code> from the access rule.', 'Uma resposta <code>application/problem+json</code> por status com o enum de <code>code</code>: erros declarados mais <code>UNAUTHORIZED</code>, <code>FORBIDDEN</code> e <code>NOT_FOUND</code> da regra de acesso.'),
      ),
    ),
    section(
      l('The audit', 'A auditoria'),
      p(
        'The module must export the app as <code>default</code> or <code>app</code>. Pass it with a path (<code>./dist/app.js</code>), not a bare name.',
        'O módulo precisa exportar o app como <code>default</code> ou <code>app</code>. Passe com caminho (<code>./dist/app.js</code>), não com nome solto.',
      ),
      code(auditCli, 'terminal'),
      table(
        l('Audit rules', 'Regras da auditoria'),
        [l('Rule', 'Regra'), l('Severity', 'Gravidade'), l('Finds', 'Acha')],
        [
          ['<code>public-sensitive-data</code>', 'error', l('A public route receives or returns <code>pii</code> or <code>health</code>.', 'Rota pública que recebe ou devolve <code>pii</code> ou <code>health</code>.')],
          ['<code>sensitive-data</code>', 'warning', l('Any other route with <code>pii</code> or <code>health</code>: record purpose and legal basis.', 'Outra rota com <code>pii</code> ou <code>health</code>: registre finalidade e base legal.')],
          ['<code>write-without-rate-limit</code>', 'warning', l('POST, PUT, PATCH or DELETE without a middleware tagged <code>\'rate-limited\'</code>.', 'POST, PUT, PATCH ou DELETE sem middleware marcado <code>\'rate-limited\'</code>.')],
          ['<code>id-without-owner</code>', 'warning', l('A <code>:id</code>, <code>:somethingId</code> or <code>:something_id</code> route without <code>owner</code> nor a policy (BOLA risk).', 'Rota com <code>:id</code>, <code>:algoId</code> ou <code>:algo_id</code> sem <code>owner</code> nem política (risco de BOLA).')],
          ['<code>public-route</code>', 'note', l('The route is public.', 'A rota é pública.')],
          ['<code>breaking-change</code>', 'error', l('Contract change against <code>--baseline</code> that breaks clients.', 'Mudança de contrato contra o <code>--baseline</code> que quebra clientes.')],
          ['<code>contract-warning</code>', 'warning', l('Contract change reviewers should notice: access, required fields, new sensitive output.', 'Mudança de contrato que a revisão deve ver: acesso, campo obrigatório, nova saída sensível.')],
        ],
      ),
      p(
        '<code>rateLimit</code> from <code>@tupik/middleware</code> tags itself <code>\'rate-limited\'</code>. For your own limiter use <code>withTags(middleware, \'rate-limited\')</code>, or change the tag with <code>--rate-limit-tag</code>. <code>--disable rule,...</code> turns rules off. <code>--fail-on</code> takes <code>error</code> (default), <code>warning</code>, <code>note</code> or <code>none</code>. Formats: <code>text</code>, <code>json</code>, <code>sarif</code>; the SARIF file uploads to GitHub code scanning.',
        'O <code>rateLimit</code> do <code>@tupik/middleware</code> se marca como <code>\'rate-limited\'</code>. Para um limitador seu, use <code>withTags(middleware, \'rate-limited\')</code>, ou troque a marca com <code>--rate-limit-tag</code>. <code>--disable regra,...</code> desliga regras. <code>--fail-on</code> aceita <code>error</code> (padrão), <code>warning</code>, <code>note</code> ou <code>none</code>. Formatos: <code>text</code>, <code>json</code>, <code>sarif</code>; o SARIF sobe no code scanning do GitHub.',
      ),
      p(
        'Some findings are right on purpose: a sign-up route is public and receives an e-mail. Accept that one finding on that route with <code>acceptAudit(rule, reason)</code> in <code>tags</code>, instead of turning the rule off for the whole app with <code>--disable</code>.',
        'Alguns achados estão certos de propósito: a rota de cadastro é pública e recebe um e-mail. Aceite aquele achado naquela rota com <code>acceptAudit(regra, motivo)</code> em <code>tags</code>, em vez de desligar a regra no app inteiro com <code>--disable</code>.',
      ),
      code(acceptCode, 'auth.ts'),
      list(
        l('The finding stays in the report as a <code>note</code> with <code>accepted</code> set to the reason, so it no longer fails <code>--fail-on warning</code> or <code>error</code>.', 'O achado fica no relatório como <code>note</code> com <code>accepted</code> igual ao motivo, então não falha mais com <code>--fail-on warning</code> ou <code>error</code>.'),
        l('The text report prints <code>accepted: &lt;reason&gt;</code>; SARIF marks the result as suppressed in source with the reason as justification.', 'O relatório em texto imprime <code>accepted: &lt;motivo&gt;</code>; o SARIF marca o resultado como suprimido no código, com o motivo como justificativa.'),
        l('The reason is mandatory: <code>acceptAudit</code> throws on an empty one, and an acceptance tag without a reason is ignored, with a message in the finding saying so.', 'O motivo é obrigatório: <code>acceptAudit</code> lança erro com motivo vazio, e uma marca de aceite sem motivo é ignorada, com uma mensagem no achado dizendo isso.'),
      ),
      p(
        '<code>tupik contract snapshot|check</code> (also the <code>tupik-contract</code> bin) records access, auth level, data classes and required body fields. "This route stopped requiring login" or "this route now returns the diagnosis" shows up in review.',
        'O <code>tupik contract snapshot|check</code> (e o bin <code>tupik-contract</code>) grava acesso, nível de auth, classes de dado e campos obrigatórios do corpo. "Esta rota deixou de exigir login" ou "esta rota passou a devolver o diagnóstico" aparece na revisão.',
      ),
      note(
        'Measured on 2026-12-01 over the repository fixture <code>contract/app.mjs</code>: <code>12 routes: 0 errors, 4 warnings, 12 notes</code>. The four warnings are <code>id-without-owner</code> on <code>/users/:id</code>.',
        'Medido em 2026-12-01 sobre a fixture do repositório <code>contract/app.mjs</code>: <code>12 routes: 0 errors, 4 warnings, 12 notes</code>. Os quatro avisos são <code>id-without-owner</code> em <code>/users/:id</code>.',
      ),
    ),
  ],
};

const testingGuide: ContentGuide = {
  slug: 'security-testing',
  lead: l(
    'The access rules become tests, and hostile input proves nothing leaks. Both run in process through app.fetch, with no server.',
    'As regras de acesso viram teste, e entrada hostil prova que nada vaza. Os dois rodam no processo via app.fetch, sem servidor.',
  ),
  sections: [
    section(
      l('Generated access tests', 'Testes de acesso gerados'),
      code(testsCode, 'security.test.ts'),
      p(
        '<code>generateAccessTests</code> creates "rejects an anonymous request (401)" for every route that needs a principal. For <code>owner</code> routes it adds "serves the owner" and "hides the owner\'s record from another principal" (403 or 404). A fixture names a valid request and, for routes with params, a record owned by <code>principals.owner</code>. A case without its fixture comes back with <code>skip</code> saying which one is missing.',
        'O <code>generateAccessTests</code> cria "rejeita pedido anônimo (401)" para toda rota que exige principal. Nas rotas com <code>owner</code>, acrescenta "atende o dono" e "esconde o registro do dono de outro principal" (403 ou 404). Uma fixture descreve um pedido válido e, nas rotas com params, um registro do <code>principals.owner</code>. O caso sem fixture volta com <code>skip</code> dizendo qual falta.',
      ),
      p(
        '<code>principals.anonymous</code> is optional. Without it the anonymous case sends nothing, so an app with <a href="/docs/middleware/csrf/"><code>csrf</code></a> answers 403 on writes before <code>access</code> gives its 401, and the test fails. Give it what a visitor without a session still carries (an anonymous CSRF cookie and header): <code>generateAccessTests</code>, <code>fuzz</code> and <code>tupik-fuzz --principals</code> (<code>{ owner, other, anonymous? }</code> in the JSON file) send it and still expect the 401. A principal\'s values win over a fixture\'s.',
        'O <code>principals.anonymous</code> é opcional. Sem ele o caso anônimo não envia nada, então um app com <a href="/docs/middleware/csrf/"><code>csrf</code></a> responde 403 nas escritas antes de o <code>access</code> dar o 401, e o teste falha. Passe o que um visitante sem sessão ainda leva (cookie e header CSRF anônimos): <code>generateAccessTests</code>, <code>fuzz</code> e <code>tupik-fuzz --principals</code> (<code>{ owner, other, anonymous? }</code> no arquivo JSON) enviam isso e continuam esperando o 401. Os valores do principal vencem os da fixture.',
      ),
      p(
        '<code>expectProblem(response, { status?, type? })</code> takes a <code>Response</code> or the <code>InjectResponse</code> of <code>createTestApp</code>, so a problem from <code>t.post(...)</code> is checked without wrapping it.',
        'O <code>expectProblem(resposta, { status?, type? })</code> aceita uma <code>Response</code> ou a <code>InjectResponse</code> do <code>createTestApp</code>, então um problem de <code>t.post(...)</code> é conferido sem embrulhar.',
      ),
    ),
    section(
      l('Fuzzing', 'Fuzz'),
      code(fuzzCli, 'terminal'),
      p(
        'Inputs come from the JSON Schema of each route, with generic inputs when there is none. Body shape and prototype pollution attacks always run; the rest is sampled from the seed (<code>runs</code>, default 30 per route). Same seed, same inputs.',
        'As entradas vêm do JSON Schema de cada rota, com entradas genéricas quando não há. Ataques de formato do corpo e de poluição de protótipo sempre rodam; o resto é sorteado pela seed (<code>runs</code>, padrão 30 por rota). Mesma seed, mesmas entradas.',
      ),
      list(
        l('Wrong types, huge strings, extreme numbers, giant arrays, deep nesting.', 'Tipos errados, strings enormes, números extremos, arrays gigantes, aninhamento profundo.'),
        l('<code>__proto__</code> and <code>constructor.prototype</code> payloads in the body and the query.', 'Payloads <code>__proto__</code> e <code>constructor.prototype</code> no corpo e na query.'),
        l('Extra fields such as <code>isAdmin</code>, <code>role</code> and <code>ownerId</code>.', 'Campos a mais como <code>isAdmin</code>, <code>role</code> e <code>ownerId</code>.'),
        l('Hostile unicode: NUL, lone surrogates, right-to-left override, zero-width characters.', 'Unicode hostil: NUL, surrogate solto, inversão direita-esquerda, caracteres de largura zero.'),
        l('Path traversal ids and ids of other principals (<code>foreignIds</code>).', 'Ids com path traversal e ids de outro principal (<code>foreignIds</code>).'),
      ),
      p(
        'A case fails on a 5xx, a thrown error, a <code>secret</code> field in any response, a <code>health</code> field sent to anyone but the owner, a success on someone else\'s record, or a value planted on <code>Object.prototype</code>. The fuzzer never throws for a finding: read <code>report.failures</code>.',
        'Um caso falha com 5xx, erro lançado, campo <code>secret</code> em qualquer resposta, campo <code>health</code> para quem não é o dono, sucesso no registro de outro, ou valor plantado em <code>Object.prototype</code>. O fuzz nunca lança erro por achado: leia <code>report.failures</code>.',
      ),
      note(
        'Measured on 2026-12-01 over <code>contract/app.mjs</code>: <code>300 cases on 12 routes (seed 1): 0 failures</code>.',
        'Medido em 2026-12-01 sobre <code>contract/app.mjs</code>: <code>300 cases on 12 routes (seed 1): 0 failures</code>.',
      ),
    ),
  ],
};

const dataMapGuide: ContentGuide = {
  slug: 'data-map',
  lead: l(
    'Which route receives and returns which personal data, generated from the code. It feeds the LGPD and GDPR records and fails CI while a route has no legal basis.',
    'Que rota recebe e devolve que dado pessoal, gerado a partir do código. Alimenta os registros da LGPD e do GDPR e falha no CI enquanto uma rota não tiver base legal.',
  ),
  sections: [
    section(
      l('Generate the map', 'Gerar o mapa'),
      code(dataMapCli, 'terminal'),
      p(
        'The map lists, per route, the <code>pii</code>, <code>health</code> and <code>secret</code> fields it receives (<code>body.email</code>) and returns (<code>201: email</code>). With <code>--out</code> it writes a Markdown file and a JSON file side by side. Purpose, legal basis, retention and notes come from an optional config the team writes:',
        'O mapa lista, por rota, os campos <code>pii</code>, <code>health</code> e <code>secret</code> que ela recebe (<code>body.email</code>) e devolve (<code>201: email</code>). Com <code>--out</code> grava um Markdown e um JSON lado a lado. Finalidade, base legal, retenção e observações vêm de um arquivo opcional escrito pela equipe:',
      ),
      code(dataMapConfig, 'privacy.json'),
      p(
        '<code>defaults</code> apply to every route and each key of <code>routes</code> is <code>METHOD /path</code>, with <code>purpose</code>, <code>legalBasis</code>, <code>retention</code> and <code>notes</code>. <code>--strict</code> exits with 1 while a route with classified data lacks purpose or legal basis.',
        '<code>defaults</code> vale para todas as rotas e cada chave de <code>routes</code> é <code>MÉTODO /caminho</code>, com <code>purpose</code>, <code>legalBasis</code>, <code>retention</code> e <code>notes</code>. O <code>--strict</code> sai com 1 enquanto uma rota com dado classificado não tiver finalidade ou base legal.',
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
