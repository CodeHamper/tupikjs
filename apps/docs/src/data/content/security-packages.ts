import { code, list, note, p, section, table, type ContentGuide } from '../guide-blocks';
import { MEASURED, commitLink } from '../tupik-measurements';
import { l } from '../i18n';
import lintCli from '../snippets/lint-cli.txt?raw';
import lintExample from '../snippets/lint-example.fragment.ts?raw';
import lintConfig from '../snippets/lint-config.txt?raw';
import lintApi from '../snippets/lint-api.fragment.ts?raw';
import lintFix from '../snippets/lint-fix.fragment.ts?raw';
import lintSsrf from '../snippets/lint-ssrf.fragment.ts?raw';
import lintSuppress from '../snippets/lint-suppress.fragment.ts?raw';
import passwordCode from '../snippets/password-code.fragment.ts?raw';
import fingerprintCode from '../snippets/password-fingerprint.fragment.ts?raw';
import pepperCode from '../snippets/password-pepper.fragment.ts?raw';
import shortHashCode from '../snippets/password-short-hash.fragment.ts?raw';
import workersCode from '../snippets/workers-code.fragment.ts?raw';

/** Guias de @tupik/lint e @tupik/password. Conferidos contra packages/lint/src, packages/password (src, workers.mjs, package.json) e os READMEs. */

const lintGuide: ContentGuide = {
  slug: 'lint',
  lead: l(
    'Static security analysis of a Tupik app on the Oxc parser. It catches injection (SQL, shell, HTML, dynamic code), requests, files and redirects steered by the client, lookups by id without the owner (BOLA), whole bodies written to the database, data leaking through responses and logs, weak cookies, CORS and cryptography, and hardcoded secrets. It also keeps three conventions of a Tupik project.',
    'Análise estática de segurança de um app Tupik com o parser Oxc. Detecta injeção (SQL, shell, HTML, código dinâmico), requisição, arquivo e redirecionamento controlados pelo cliente, consulta por id sem dono (BOLA), corpo inteiro gravado no banco, dado que vaza por resposta ou log, cookie, CORS e criptografia fracos, e segredo escrito no código. Também checa três convenções de um projeto Tupik.',
  ),
  sections: [
    section(
      l('Run it', 'Rodar'),
      code(lintCli, 'terminal'),
      p(
        'Exit code 0 when clean or only warnings, 1 with at least one error, 2 for bad usage or config. Output: <code>text</code>, <code>json</code> or <code>sarif</code>. <code>node_modules</code>, <code>dist</code>, <code>build</code>, <code>coverage</code> and <code>.d.ts</code> files are always skipped. <code>npx tupik lint</code> runs the same binary.',
        'Código de saída 0 quando limpo ou só com avisos, 1 com ao menos um erro, 2 para uso ou configuração inválidos. Saída: <code>text</code>, <code>json</code> ou <code>sarif</code>. <code>node_modules</code>, <code>dist</code>, <code>build</code>, <code>coverage</code> e arquivos <code>.d.ts</code> são sempre ignorados. <code>npx tupik lint</code> roda o mesmo binário.',
      ),
    ),
    section(
      l('Rules', 'Regras'),
      p(
        '24 rules: 21 security rules and 3 conventions of a Tupik project. <code>tupik-lint --help</code> lists them with their default severity. The rules that ask "does request data reach this call?" follow <code>ctx.body</code>, <code>ctx.query</code>, <code>ctx.params</code>, <code>ctx.headers</code>, cookies, <code>ctx.req.url</code> and <code>await ctx.req.json()</code> through local variables, templates and string methods, inside one file.',
        '24 regras: 21 de segurança e 3 convenções de um projeto Tupik. O <code>tupik-lint --help</code> lista todas com a gravidade padrão. As regras que perguntam "o dado da requisição chega nesta chamada?" seguem <code>ctx.body</code>, <code>ctx.query</code>, <code>ctx.params</code>, <code>ctx.headers</code>, cookies, <code>ctx.req.url</code> e <code>await ctx.req.json()</code> por variáveis locais, templates e métodos de string, dentro de um arquivo.',
      ),
      table(
        l('Injection rules', 'Regras de injeção'),
        [l('Rule', 'Regra'), l('Default', 'Padrão'), l('Catches', 'O que pega')],
        [
          ['<code>tupik/no-sql-injection</code>', 'error', l('SQL text built with a template or <code>+</code> and passed to <code>query</code>, <code>execute</code>, <code>prepare</code>, <code>raw</code> and the like. Request data is always reported; so is any other value that is not a constant, because a repository function cannot know its callers. Bound parameters, <code>sql</code> tagged templates, placeholder lists and table names from the code are not reported.', 'Texto SQL montado com template ou <code>+</code> e passado para <code>query</code>, <code>execute</code>, <code>prepare</code>, <code>raw</code> e afins. Dado da requisição é sempre reportado; qualquer outro valor que não seja constante também, porque uma função de repositório não sabe quem a chama. Parâmetro vinculado, template <code>sql</code>, lista de placeholders e nome de tabela vindo do código não são reportados.')],
          ['<code>tupik/no-command-injection</code>', 'error', l('<code>exec</code> or <code>execSync</code> of <code>node:child_process</code> with anything but a literal, <code>spawn</code> or <code>execFile</code> with <code>shell: true</code>, and a shell started with <code>-c</code> and a dynamic script. The rule follows the import, so an <code>exec</code> of another object is not reported.', '<code>exec</code> ou <code>execSync</code> do <code>node:child_process</code> com algo que não seja literal, <code>spawn</code> ou <code>execFile</code> com <code>shell: true</code>, e shell aberto com <code>-c</code> e script dinâmico. A regra segue o import, então um <code>exec</code> de outro objeto não é reportado.')],
          ['<code>tupik/no-dynamic-code</code>', 'error', l('<code>eval</code>, <code>new Function</code> with a dynamic body, a string passed to <code>setTimeout</code> or <code>setInterval</code>, and <code>node:vm</code> scripts with a dynamic source.', '<code>eval</code>, <code>new Function</code> com corpo dinâmico, string passada para <code>setTimeout</code> ou <code>setInterval</code>, e script do <code>node:vm</code> com fonte dinâmica.')],
          ['<code>tupik/no-unescaped-html</code>', 'error', l('Request data placed in HTML without escaping: <code>ctx.html</code>, a <code>text/html</code> <code>Response</code>, <code>dangerouslySetInnerHTML</code>, <code>innerHTML</code>, <code>insertAdjacentHTML</code>, <code>document.write</code>. <code>escapeHtml</code> from <code>@tupik/pages</code> clears the value; JSX text is already escaped.', 'Dado da requisição colocado em HTML sem escape: <code>ctx.html</code>, <code>Response</code> <code>text/html</code>, <code>dangerouslySetInnerHTML</code>, <code>innerHTML</code>, <code>insertAdjacentHTML</code>, <code>document.write</code>. O <code>escapeHtml</code> do <code>@tupik/pages</code> libera o valor; texto em JSX já sai escapado.')],
          ['<code>tupik/no-unsafe-regex</code>', 'warn', l('A pattern built from request data (<code>new RegExp(ctx.query.q)</code>), and a repetition inside a repetition in any pattern (<code>(a+)+</code>), which backtracks for seconds on a short input.', 'Padrão montado com dado da requisição (<code>new RegExp(ctx.query.q)</code>), e repetição dentro de repetição em qualquer padrão (<code>(a+)+</code>), que faz o backtracking levar segundos com uma entrada curta.')],
        ],
      ),
      table(
        l('Rules for requests, files and redirects steered by the client', 'Regras para requisição, arquivo e redirecionamento controlados pelo cliente'),
        [l('Rule', 'Regra'), l('Default', 'Padrão'), l('Catches', 'O que pega')],
        [
          ['<code>tupik/no-ssrf</code>', 'warn', l('<code>fetch</code>, <code>new Request</code> or <code>http.get</code> with a URL whose host comes from the request, including the first argument of <code>new URL(value, base)</code>. A fixed origin with request data in the path or query is not reported.', '<code>fetch</code>, <code>new Request</code> ou <code>http.get</code> com URL cujo host vem da requisição, inclusive o primeiro argumento de <code>new URL(valor, base)</code>. Origem fixa com dado da requisição no caminho ou na query não é reportada.')],
          ['<code>tupik/no-path-traversal</code>', 'warn', l('A file-system call (<code>node:fs</code>, <code>Bun.file</code>, <code>Deno.readFile</code>) whose path is built from request data. <code>join</code> and <code>resolve</code> do not contain it; <code>basename</code>, a prefix check after resolving or a lookup by key do.', 'Chamada ao sistema de arquivos (<code>node:fs</code>, <code>Bun.file</code>, <code>Deno.readFile</code>) com caminho montado a partir da requisição. <code>join</code> e <code>resolve</code> não protegem o caminho; <code>basename</code>, a checagem de prefixo depois de resolver e a busca por chave protegem.')],
          ['<code>tupik/no-open-redirect</code>', 'warn', l('<code>ctx.redirect</code>, <code>Response.redirect</code> or a <code>location</code> header whose destination the client chooses. <code>\'/\' + next</code> counts: it can become <code>//host</code>. A path under a fixed prefix is not reported.', '<code>ctx.redirect</code>, <code>Response.redirect</code> ou header <code>location</code> cujo destino o cliente escolhe. <code>\'/\' + next</code> conta: pode virar <code>//host</code>. Caminho sob um prefixo fixo não é reportado.')],
        ],
      ),
      table(
        l('Rules for authorization, data exposure and secrets', 'Regras de autorização, exposição de dado e segredo'),
        [l('Rule', 'Regra'), l('Default', 'Padrão'), l('Catches', 'O que pega')],
        [
          ['<code>tupik/no-unscoped-lookup</code>', 'warn', l('Lookup by a route param (Drizzle <code>where</code>, D1 <code>bind</code>, Prisma finders, <code>query</code>, <code>sql</code> templates) without owner, tenant or principal in the same filter and without <code>access: { owner }</code>.', 'Consulta por param da rota (Drizzle <code>where</code>, D1 <code>bind</code>, Prisma, <code>query</code>, template <code>sql</code>) sem dono, tenant ou principal no mesmo filtro e sem <code>access: { owner }</code>.')],
          ['<code>tupik/no-mass-assignment</code>', 'warn', l('In a route without <code>schema.body</code>, the whole body written to the database: <code>values(ctx.body)</code>, <code>set(ctx.body)</code>, <code>create({ data: body })</code>, <code>{ ...ctx.body }</code>. The client sets any column, such as <code>role</code> or <code>ownerId</code>.', 'Em rota sem <code>schema.body</code>, o corpo inteiro gravado no banco: <code>values(ctx.body)</code>, <code>set(ctx.body)</code>, <code>create({ data: body })</code>, <code>{ ...ctx.body }</code>. O cliente pode definir qualquer coluna, como <code>role</code> ou <code>ownerId</code>.')],
          ['<code>tupik/no-dynamic-key-write</code>', 'warn', l('<code>obj[key] = value</code> or <code>Reflect.set</code> with a key taken from the body, query, params, headers or cookies, and <code>Object.assign</code> or deep merge with request data (prototype pollution through <code>__proto__</code>). An allow-list check or <code>Object.hasOwn</code> before the write counts as a guard.', '<code>obj[key] = value</code> ou <code>Reflect.set</code> com chave vinda do body, query, params, headers ou cookies, e <code>Object.assign</code> ou merge profundo com dado da requisição (prototype pollution por <code>__proto__</code>). Checar uma lista de chaves permitidas ou <code>Object.hasOwn</code> antes de gravar conta como guarda.')],
          ['<code>tupik/no-raw-row-response</code>', 'warn', l('Handler returns <code>SELECT *</code>, <code>select()</code> or <code>returning()</code> without columns, Prisma without <code>select</code>. Skipped when the route declares <code>schema.response</code>, except for a hand-built response (<code>Response.json(row)</code>, <code>ctx.text(JSON.stringify(row))</code>), which is not cut.', 'Handler devolve <code>SELECT *</code>, <code>select()</code> ou <code>returning()</code> sem colunas, Prisma sem <code>select</code>. Ignorado quando a rota declara <code>schema.response</code>, exceto em resposta montada à mão (<code>Response.json(row)</code>, <code>ctx.text(JSON.stringify(row))</code>), que não é cortada.')],
          ['<code>tupik/no-leaky-response</code>', 'warn', l('A response with a stack trace (<code>err.stack</code>), the whole environment (<code>process.env</code>, <code>ctx.runtime.env</code>) or a variable named like a secret (<code>env.JWT_SECRET</code>). A secret passed to a function is being used, not sent, and is not reported.', 'Resposta com stack trace (<code>err.stack</code>), o ambiente inteiro (<code>process.env</code>, <code>ctx.runtime.env</code>) ou variável com nome de segredo (<code>env.JWT_SECRET</code>). Segredo passado para uma função está sendo usado, não enviado, e não é reportado.')],
          ['<code>tupik/no-log-request-data</code>', 'warn', l('<code>console</code> or <code>logger</code> with <code>ctx.body</code>, request headers, <code>authorization</code> or <code>cookie</code> values, tokens or passwords.', '<code>console</code> ou <code>logger</code> com <code>ctx.body</code>, headers da requisição, valor de <code>authorization</code> ou <code>cookie</code>, token ou senha.')],
          ['<code>tupik/no-hardcoded-secret</code>', 'error', l('Known key formats (Stripe, GitHub, AWS, Slack, Google, OpenAI and Anthropic, PEM, JWT) anywhere; random values in names like <code>secret</code>, <code>token</code>, <code>apiKey</code>, <code>password</code>.', 'Formatos conhecidos de chave (Stripe, GitHub, AWS, Slack, Google, OpenAI e Anthropic, PEM, JWT) em qualquer lugar; valor aleatório em nomes como <code>secret</code>, <code>token</code>, <code>apiKey</code>, <code>password</code>.')],
        ],
      ),
      table(
        l('Rules for cookies, CORS and cryptography', 'Regras de cookie, CORS e criptografia'),
        [l('Rule', 'Regra'), l('Default', 'Padrão'), l('Catches', 'O que pega')],
        [
          ['<code>tupik/no-insecure-cookie</code>', 'warn', l('The secure defaults of <code>ctx.setCookie</code> turned off with a literal (<code>secure: false</code>, <code>sameSite: false</code>, <code>httpOnly: false</code> on a login cookie), and a <code>Set-Cookie</code> string written by hand without <code>HttpOnly</code>, <code>Secure</code> or <code>SameSite</code>.', 'Os padrões seguros do <code>ctx.setCookie</code> desligados com literal (<code>secure: false</code>, <code>sameSite: false</code>, <code>httpOnly: false</code> em cookie de login), e string <code>Set-Cookie</code> escrita à mão sem <code>HttpOnly</code>, <code>Secure</code> ou <code>SameSite</code>.')],
          ['<code>tupik/no-permissive-cors</code>', 'warn', l('<code>cors</code> with <code>credentials: true</code> and every origin allowed, a loose origin test (<code>includes</code>, <code>startsWith</code>, <code>endsWith</code> without the dot, a pattern without <code>^</code> and <code>$</code>), and the request <code>Origin</code> copied into <code>access-control-allow-origin</code>.', '<code>cors</code> com <code>credentials: true</code> e qualquer origem aceita, teste frouxo de origem (<code>includes</code>, <code>startsWith</code>, <code>endsWith</code> sem o ponto, padrão sem <code>^</code> e <code>$</code>), e o <code>Origin</code> da requisição copiado para <code>access-control-allow-origin</code>.')],
          ['<code>tupik/no-weak-crypto</code>', 'warn', l('MD5 and SHA-1 digests, DES, RC4 and ECB ciphers, <code>createCipher</code>, a fixed IV or nonce (<code>Buffer.alloc(16)</code>, a literal, <code>new Uint8Array(12)</code>) and the JWT algorithm <code>none</code>.', 'Digest MD5 e SHA-1, cifras DES, RC4 e modo ECB, <code>createCipher</code>, IV ou nonce fixo (<code>Buffer.alloc(16)</code>, literal, <code>new Uint8Array(12)</code>) e o algoritmo <code>none</code> de JWT.')],
          ['<code>tupik/no-insecure-random</code>', 'warn', l('<code>Math.random()</code> in a value named like a token, secret, password, nonce, salt, session id or verification code. Use <code>crypto.randomUUID()</code> or <code>crypto.getRandomValues</code>.', '<code>Math.random()</code> em valor com nome de token, segredo, senha, nonce, salt, id de sessão ou código de verificação. Use <code>crypto.randomUUID()</code> ou <code>crypto.getRandomValues</code>.')],
          ['<code>tupik/no-timing-unsafe-compare</code>', 'warn', l('A signature, API key, password or token compared with <code>===</code>. Compare in constant time: <code>timingSafeEqual</code>, <code>crypto.subtle.verify</code>, or <code>webhookSignature</code> from <a href="/docs/middleware/"><code>@tupik/middleware</code></a>.', 'Assinatura, chave de API, senha ou token comparado com <code>===</code>. Compare em tempo constante: <code>timingSafeEqual</code>, <code>crypto.subtle.verify</code>, ou o <code>webhookSignature</code> do <a href="/docs/middleware/"><code>@tupik/middleware</code></a>.')],
          ['<code>tupik/no-disabled-tls-verify</code>', 'error', l('<code>rejectUnauthorized: false</code>, <code>NODE_TLS_REJECT_UNAUTHORIZED=0</code> and a <code>checkServerIdentity</code> that always passes.', '<code>rejectUnauthorized: false</code>, <code>NODE_TLS_REJECT_UNAUTHORIZED=0</code> e um <code>checkServerIdentity</code> que sempre passa.')],
        ],
      ),
      table(
        l('Convention rules', 'Regras de convenção'),
        [l('Rule', 'Regra'), l('Default', 'Padrão'), l('Catches', 'O que pega')],
        [
          ['<code>tupik/relative-import-extension</code>', 'warn', l('Relative <code>import</code>, <code>export ... from</code> or <code>import()</code> without a file extension, or pointing at a folder. Native ESM adds no extension and looks up no <code>index.js</code>: write <code>./user.js</code>. Turn it <code>off</code> where a bundler resolves every import.', '<code>import</code>, <code>export ... from</code> ou <code>import()</code> relativo sem extensão de arquivo, ou apontando para uma pasta. O ESM nativo não acrescenta extensão nem procura <code>index.js</code>: escreva <code>./user.js</code>. Desligue com <code>off</code> onde um bundler resolve todos os imports.')],
          ['<code>tupik/no-decorators</code>', 'warn', l('A decorator (<code>@Something</code>) on a class, method, property, accessor or parameter, and an import of <code>reflect-metadata</code>. Routes, access and dependencies are declared with fluent builders and inferred types; the framework reads no decorator metadata.', 'Um decorator (<code>@Algo</code>) em classe, método, propriedade, accessor ou parâmetro, e um import de <code>reflect-metadata</code>. Rotas, acesso e dependências são declarados com builders fluentes e tipos inferidos; o framework não lê metadado de decorator.')],
          ['<code>tupik/no-process-env-in-handler</code>', 'warn', l('<code>process.env</code> or <code>Bun.env</code> read inside a route handler: it runs on every request, is not validated or typed, and does not exist on edge runtimes. Validate once at startup with <a href="/docs/env/"><code>@tupik/env</code></a> and pass the value in. Reads at module level are not reported.', '<code>process.env</code> ou <code>Bun.env</code> lido dentro de um handler de rota: roda a cada requisição, não é validado nem tipado, e não existe nos runtimes edge. Valide uma vez na inicialização com o <a href="/docs/env/"><code>@tupik/env</code></a> e passe o valor adiante. Leitura no nível do módulo não é reportada.')],
        ],
      ),
      code(lintExample, 'notes.ts'),
    ),
    section(
      l('What clears a value', 'O que libera um valor'),
      list(
        l('A number conversion (<code>Number(x)</code>), a lookup by key (<code>TABLE[x]</code>), a replace that keeps an allow-list of characters, or a call to a function of yours (<code>toSlug(x)</code>, <code>schema.parse(x)</code>): the analysis does not guess what it does.', 'Conversão para número (<code>Number(x)</code>), busca por chave (<code>TABELA[x]</code>), replace que mantém uma lista de caracteres permitidos, ou chamada a uma função sua (<code>toSlug(x)</code>, <code>schema.parse(x)</code>): a análise não adivinha o que ela faz.'),
        l('The sanitizer of the rule: <code>escapeHtml</code> for HTML, <code>basename</code> for paths, <code>encodeURIComponent</code> for URLs.', 'O sanitizador da regra: <code>escapeHtml</code> para HTML, <code>basename</code> para caminho, <code>encodeURIComponent</code> para URL.'),
        l('A check that runs first: an <code>if</code> that calls something with the value and leaves (<code>if (!ALLOWED.has(host)) return</code>), an assertion (<code>assertPublicUrl(url)</code>), or a ternary around the use. A presence check (<code>if (!url) return</code>) is not validation.', 'Uma checagem que roda antes: um <code>if</code> que chama algo com o valor e sai (<code>if (!ALLOWED.has(host)) return</code>), uma asserção (<code>assertPublicUrl(url)</code>), ou um ternário em volta do uso. Checar só a presença (<code>if (!url) return</code>) não é validação.'),
      ),
      code(lintFix, 'routes.ts'),
    ),
    section(
      l('The run-time half of no-ssrf', 'A outra metade do no-ssrf, em execução'),
      p(
        '<code>tupik/no-ssrf</code> finds the call; <code>assertPublicHttpsUrl</code> from <a href="/docs/middleware/"><code>@tupik/middleware</code></a> checks the value on each request. It accepts <code>https:</code> only, without a user name or password, and throws <code>TypeError</code> for <code>localhost</code> and for IP literals in private, link-local (cloud metadata), CGNAT, documentation, multicast and reserved ranges, also when written as <code>2130706433</code>, <code>127.1</code> or <code>::ffff:7f00:1</code>. The rule accepts a URL that went through it. <code>isPublicHttpsUrl</code> answers with a boolean, and <code>allowedHosts</code> restricts the call to the hosts you list.',
        'O <code>tupik/no-ssrf</code> encontra a chamada; o <code>assertPublicHttpsUrl</code> do <a href="/docs/middleware/"><code>@tupik/middleware</code></a> confere o valor a cada requisição. Aceita só <code>https:</code>, sem usuário nem senha, e lança <code>TypeError</code> para <code>localhost</code> e para IP literal em faixa privada, link-local (metadados da nuvem), CGNAT, de documentação, multicast ou reservada, também quando escrito como <code>2130706433</code>, <code>127.1</code> ou <code>::ffff:7f00:1</code>. A regra aceita a URL que passou por ele. O <code>isPublicHttpsUrl</code> responde com um booleano, e <code>allowedHosts</code> restringe a chamada aos hosts que você listar.',
      ),
      code(lintSsrf, 'webhooks.ts'),
      note(
        'The check reads the text of the URL and does no DNS lookup. A public name can resolve to a private address (DNS rebinding included): use <code>allowedHosts</code>, or resolve the name, check each address with <code>isBlockedIpAddress</code> and connect to the one you checked. A public host can also redirect to an internal one: keep <code>redirect: \'manual\'</code> and check each <code>location</code> before following it.',
        'A checagem lê o texto da URL e não consulta DNS. Um nome público pode resolver para um endereço privado (inclusive por DNS rebinding): use <code>allowedHosts</code>, ou resolva o nome, confira cada endereço com <code>isBlockedIpAddress</code> e conecte no que foi conferido. Um host público também pode redirecionar para um interno: mantenha <code>redirect: \'manual\'</code> e confira cada <code>location</code> antes de seguir.',
      ),
    ),
    section(
      l('Presets and suppression', 'Presets e supressão'),
      table(
        l('Lint presets', 'Presets do lint'),
        [l('Preset', 'Preset'), l('What runs', 'O que roda')],
        [
          ['<code>recommended</code>', l('Default. Every rule at its default severity.', 'Padrão. Todas as regras na gravidade padrão.')],
          ['<code>security</code>', l('Only the security rules; the three conventions are off.', 'Só as regras de segurança; as três convenções ficam desligadas.')],
          ['<code>strict</code>', l('Security rules as <code>error</code>, so any security finding exits with 1.', 'Regras de segurança como <code>error</code>, então qualquer achado de segurança sai com 1.')],
        ],
      ),
      p(
        'Set <code>"preset"</code> in the config or pass <code>--preset</code>, which wins; <code>rules</code> then overrides per rule. A comment silences one finding where it is, and the text after <code> -- </code> keeps the reason next to the code. Name the rule: a comment without ids silences every rule on that line. An id without the <code>tupik/</code> prefix, or an unknown id, silences nothing and is reported as <code>tupik/invalid-suppression</code>.',
        'Defina <code>"preset"</code> na configuração ou passe <code>--preset</code>, que vence; <code>rules</code> depois sobrescreve por regra. Um comentário silencia um achado onde ele está, e o texto depois de <code> -- </code> deixa o motivo ao lado do código. Dê o nome da regra: comentário sem ids silencia todas as regras daquela linha. Um id sem o prefixo <code>tupik/</code>, ou um id desconhecido, não silencia nada e aparece como <code>tupik/invalid-suppression</code>.',
      ),
      code(lintSuppress, 'etag.ts'),
      p(
        'In SARIF, each rule carries its category and the weakness id as a tag (<code>external/cwe/cwe-089</code>), so code scanning groups the alerts by class.',
        'No SARIF, cada regra leva a categoria e o id da fraqueza como tag (<code>external/cwe/cwe-089</code>), e o code scanning agrupa os alertas por classe.',
      ),
    ),
    section(
      l('Configuration and API', 'Configuração e API'),
      p(
        '<code>tupik-lint.config.json</code> in the working directory (or <code>--config &lt;file&gt;</code>), else the <code>tupikLint</code> field of <code>package.json</code>. Severities: <code>off</code>, <code>warn</code>, <code>error</code>.',
        '<code>tupik-lint.config.json</code> no diretório de trabalho (ou <code>--config &lt;file&gt;</code>), senão o campo <code>tupikLint</code> do <code>package.json</code>. Gravidades: <code>off</code>, <code>warn</code>, <code>error</code>.',
      ),
      code(lintConfig, 'tupik-lint.config.json'),
      code(lintApi, 'lint.ts'),
    ),
    section(
      l('Limits', 'Limites'),
      list(
        l('The analysis is syntactic and per file. A lookup inside a repository function in another file is not followed, and neither is request data passed to a function in another file.', 'A análise é sintática e por arquivo. Uma consulta dentro de uma função de repositório em outro arquivo não é seguida, e o mesmo vale para dado da requisição passado a uma função de outro arquivo.'),
        l('Types are not read: a param validated as a number by <code>schema.params</code> still counts as request data. Convert it (<code>Number(id)</code>) or silence the line with a reason.', 'Tipos não são lidos: um param validado como número pelo <code>schema.params</code> ainda conta como dado da requisição. Converta (<code>Number(id)</code>) ou silencie a linha com o motivo.'),
        l('Treat findings as review prompts. The runtime guarantees are <code>access: { owner }</code> and the route <code>schema</code>.', 'Trate os achados como pontos de revisão. As garantias em execução são o <code>access: { owner }</code> e o <code>schema</code> da rota.'),
        l('Test fixtures with fake tokens show up in <code>no-hardcoded-secret</code>: ignore them in the config.', 'Fixtures de teste com token falso aparecem no <code>no-hardcoded-secret</code>: configure para ignorá-las.'),
      ),
    ),
  ],
};

const passwordGuide: ContentGuide = {
  slug: 'password',
  lead: l(
    'Cloudflare Workers only ship PBKDF2 in WebCrypto. @tupik/password brings Argon2id (RFC 9106), the algorithm OWASP recommends, as a 34.4 kB WebAssembly module (12.9 kB gzip) with no JS glue and no runtime dependencies.',
    'O Cloudflare Workers só oferece PBKDF2 no WebCrypto. O @tupik/password traz o Argon2id (RFC 9106), recomendado pela OWASP, num módulo WebAssembly de 34,4 kB (12,9 kB com gzip), sem código de integração em JS e sem dependências.',
  ),
  sections: [
    section(
      l('Hash and verify', 'Gerar e conferir'),
      code('npm install @tupik/password', 'terminal'),
      code(passwordCode, 'login.ts'),
      p(
        '<code>verifyPassword</code> answers <code>false</code> for a wrong password and throws <code>TypeError</code> for a malformed PHC string: that is a storage bug, not a failed login. A stored hash whose costs pass <code>maxMemoryCost</code> (256 MiB), <code>maxTimeCost</code> (10) or <code>maxParallelism</code> (16) throws <code>RangeError</code> before hashing, so a tampered row cannot pin the CPU or the memory. <code>needsRehash</code> is <code>true</code> when the stored costs or tag length differ from the target.',
        'O <code>verifyPassword</code> responde <code>false</code> para senha errada e lança <code>TypeError</code> para um PHC malformado: isso é defeito no armazenamento, e não uma senha errada. Um hash guardado com custos acima de <code>maxMemoryCost</code> (256 MiB), <code>maxTimeCost</code> (10) ou <code>maxParallelism</code> (16) lança <code>RangeError</code> antes do cálculo, então uma linha adulterada não prende a CPU nem a memória. O <code>needsRehash</code> devolve <code>true</code> quando os custos ou o tamanho do hash guardados diferem do alvo.',
      ),
    ),
    section(
      l('Loading the module', 'Carregando o módulo'),
      list(
        l('<strong>Node.js, Bun, Deno:</strong> nothing to do. The first call reads the <code>.wasm</code> that ships in the package.', '<strong>Node.js, Bun, Deno:</strong> nada a fazer. A primeira chamada lê o <code>.wasm</code> que vem no pacote.'),
        l('<strong>Cloudflare Workers:</strong> import from <code>@tupik/password/workers</code>. Workers cannot compile WebAssembly from bytes at runtime, so this entry imports the <code>.wasm</code> (Wrangler turns it into a <code>WebAssembly.Module</code>) and calls <code>initPassword</code> for you.', '<strong>Cloudflare Workers:</strong> importe de <code>@tupik/password/workers</code>. O Workers não compila WebAssembly a partir de bytes em tempo de execução; essa entrada importa o <code>.wasm</code> (o Wrangler o transforma em <code>WebAssembly.Module</code>) e chama o <code>initPassword</code> por você.'),
        l('<strong>Anything else:</strong> <code>await initPassword(bytes | WebAssembly.Module | Response)</code> before the first hash.', '<strong>Outros:</strong> <code>await initPassword(bytes | WebAssembly.Module | Response)</code> antes do primeiro hash.'),
      ),
      code(workersCode, 'worker.ts'),
    ),
    section(
      l('Options', 'Opções'),
      p(
        '<code>profile</code> (<code>owasp</code> by default, or <code>light</code>), <code>memoryCost</code> (KiB), <code>timeCost</code>, <code>parallelism</code>, <code>hashLength</code> (32), <code>saltLength</code> (16), <code>secret</code> (a pepper kept outside the database; <code>undefined</code> or an empty value, as from a missing environment variable, throws, so leave it out for no pepper), <code>maxPasswordBytes</code> (1024: a longer password throws on hash and returns <code>false</code> on verify, so a huge "password" cannot burn CPU) and <code>normalize: \'NFC\'</code> (off by default for compatibility; use the same value on both sides).',
        '<code>profile</code> (<code>owasp</code> por padrão, ou <code>light</code>), <code>memoryCost</code> (KiB), <code>timeCost</code>, <code>parallelism</code>, <code>hashLength</code> (32), <code>saltLength</code> (16), <code>secret</code> (pepper guardado fora do banco; <code>undefined</code> ou valor vazio, como numa variável de ambiente ausente, lança erro, então omita a opção para não usar pepper), <code>maxPasswordBytes</code> (1024: senha maior lança erro no hash e devolve <code>false</code> na verificação, então uma "senha" enorme não consome CPU) e <code>normalize: \'NFC\'</code> (desligado por padrão para manter compatibilidade; use o mesmo valor nos dois lados).',
      ),
    ),
    {
      id: 'add-a-pepper-to-existing-hashes',
      ...section(
        l('Add a pepper to existing hashes', 'Adicionar um pepper a hashes existentes'),
        p(
          'A hash made without a pepper does not verify once <code>secret</code> is set: <code>verifyPassword</code> answers <code>false</code>, as for a wrong password. The PHC string does not record whether a pepper was used, so <code>needsRehash</code> does not detect it either. To check such a hash, leave <code>secret</code> out. The password is only known at sign-in, so migrate there:',
          'Um hash criado sem pepper deixa de conferir quando o <code>secret</code> é configurado: o <code>verifyPassword</code> responde <code>false</code>, como numa senha errada. A string PHC não registra se houve pepper, então o <code>needsRehash</code> também não detecta esse caso. Para conferir um hash desses, omita o <code>secret</code>. A senha só é conhecida no login, então migre ali:',
        ),
        code(pepperCode, 'login.ts'),
        p(
          'During the migration a wrong password costs two verifications, and the sign-in that updates a hash costs two and a new hash: check it against the CPU limit of your plan on Workers. End the migration by removing the second check; users who did not sign in until then need a password reset. To replace a pepper, pass the old one as <code>secret</code> in the second check.',
          'Durante a migração, uma senha errada custa duas verificações, e o login que atualiza o hash custa duas e um hash novo: no Workers, confira o limite de CPU do seu plano. Para encerrar a migração, remova a segunda verificação; quem não entrou até lá precisa redefinir a senha. Para trocar de pepper, passe o antigo como <code>secret</code> na segunda verificação.',
        ),
        note(
          'The new hash has another fingerprint, so adding or replacing a pepper ends every session and token of that user that carries a <code>passwordFingerprint</code> (<a href="#end-the-old-sessions-when-the-password-changes">next section</a>), on every device. Keep the assignment to <code>user.passwordHash</code>: a token issued in the same sign-in with the fingerprint of the old hash is already invalid.',
          'O hash novo tem outro fingerprint, então adicionar ou trocar o pepper encerra toda sessão e todo token daquele usuário que leva um <code>passwordFingerprint</code> (<a href="#end-the-old-sessions-when-the-password-changes">próxima seção</a>), em todos os aparelhos. Mantenha a atribuição a <code>user.passwordHash</code>: um token emitido no mesmo login com o fingerprint do hash antigo já nasce inválido.',
        ),
        p(
          'The example uses the default <code>owasp</code> profile. If you hash with other costs, pass them to both calls: <code>needsRehash(user.passwordHash, { profile: \'light\' })</code> and <code>hashPassword(password, { ...pepper, profile: \'light\' })</code>. Without them a <code>light</code> hash is replaced by an <code>owasp</code> one (<code>m=19456,t=2</code>), which does not fit the CPU limit of the free plan on Workers.',
          'O exemplo usa o perfil padrão, <code>owasp</code>. Se você usa outros custos, passe-os nas duas chamadas: <code>needsRehash(user.passwordHash, { profile: \'light\' })</code> e <code>hashPassword(password, { ...pepper, profile: \'light\' })</code>. Sem eles, um hash <code>light</code> é trocado por um <code>owasp</code> (<code>m=19456,t=2</code>), que não cabe no limite de CPU do plano grátis do Workers.',
        ),
        p(
          'Before 1.23.1, <code>hashPassword</code> accepted <code>secret: undefined</code> or an empty value and hashed without a pepper. Now <code>hashPassword</code> and <code>verifyPassword</code> throw <code>TypeError</code>. Hashes made that way have no pepper: migrate them as above.',
          'Antes da 1.23.1, o <code>hashPassword</code> aceitava <code>secret: undefined</code> ou um valor vazio e gerava o hash sem pepper. Agora o <code>hashPassword</code> e o <code>verifyPassword</code> lançam <code>TypeError</code>. Os hashes criados assim não têm pepper: migre-os como acima.',
        ),
      ),
    },
    {
      id: 'end-the-old-sessions-when-the-password-changes',
      ...section(
        l('End the old sessions when the password changes', 'Encerrar as sessões antigas quando a senha muda'),
        p(
          '<code>passwordFingerprint(phc)</code> is the SHA-256 of the stored PHC string, in base64url. Put it in the session or in a long-lived token and compare it with the hash stored now. A new password has a new salt, so everything issued before the change stops matching.',
          'O <code>passwordFingerprint(phc)</code> é o SHA-256 da string PHC guardada, em base64url. Ponha-o na sessão ou num token de longa duração e compare com o hash guardado agora. Uma senha nova tem um salt novo, então tudo o que foi emitido antes da troca deixa de conferir.',
        ),
        code(fingerprintCode, 'session.ts'),
        p(
          'The check costs one read of the user. A rehash (<code>needsRehash</code>) also changes the fingerprint, even with the same password: compute it from the new hash, after the rehash. So does a <a href="#add-a-pepper-to-existing-hashes">new pepper</a>, at the next sign-in of each user. A malformed PHC string throws <code>TypeError</code>. The PHC string carries a random salt, so the fingerprint does not help to guess the password.',
          'A checagem custa uma leitura do usuário. Um rehash (<code>needsRehash</code>) também muda o fingerprint, mesmo com a mesma senha: calcule-o a partir do hash novo, depois do rehash. Um <a href="#add-a-pepper-to-existing-hashes">pepper novo</a> também, no próximo login de cada usuário. Uma string PHC malformada lança <code>TypeError</code>. A string PHC leva um salt aleatório, então o fingerprint não ajuda a adivinhar a senha.',
        ),
      ),
    },
    section(
      l('Rate-limit keys without the value', 'Chave de limite sem gravar o dado'),
      p(
        '<code>shortHash(value, { secret, bytes })</code> turns an IP, an e-mail or a slug into a short base64url key: 12 bytes by default, 8 to 32. With <code>secret</code> (32 bytes or more) it is HMAC-SHA-256; without it, plain SHA-256. <code>secret: undefined</code>, as from a missing environment variable, throws. The HMAC key is derived from the secret for this function alone, so a hash is never a valid signature of a JWT or CSRF token made with the same secret.',
        'O <code>shortHash(valor, { secret, bytes })</code> transforma um IP, um e-mail ou um slug numa chave curta em base64url: 12 bytes por padrão, de 8 a 32. Com <code>secret</code> (32 bytes ou mais) é HMAC-SHA-256; sem ele, SHA-256 puro. <code>secret: undefined</code>, como numa variável de ambiente ausente, lança erro. A chave HMAC é derivada do segredo só para esta função, então um hash nunca é assinatura válida de um JWT ou token CSRF feito com o mesmo segredo.',
      ),
      code(shortHashCode, 'login-limit.ts'),
      note(
        'The secret is what gives privacy. Without it, whoever reads the store hashes every IPv4 address, or a list of e-mails, and finds the value. The value is hashed as given: normalize it first. Do not use <code>shortHash</code> for passwords.',
        'O segredo é o que dá privacidade. Sem ele, quem lê o armazenamento calcula o hash de todos os endereços IPv4, ou de uma lista de e-mails, e descobre o valor. O valor entra no hash como veio: normalize antes. Não use o <code>shortHash</code> para senhas.',
      ),
    ),
    section(
      l('Cost and the Workers CPU limit', 'Custo e o limite de CPU do Workers'),
      table(
        l('Hash cost per profile', 'Custo do hash por perfil'),
        [l('Profile', 'Perfil'), l('m / t / p', 'm / t / p'), l(`WASM (Node.js 24, ${MEASURED.version})`, `WASM (Node.js 24, ${MEASURED.version})`), l('WASM (Cloudflare Worker, 1.1.0)', 'WASM (Cloudflare Worker, 1.1.0)'), l('Native @node-rs/argon2', 'Nativo @node-rs/argon2')],
        [
          ['<code>owasp</code>', '19456 KiB / 2 / 1', l('about 37 to 40 ms', 'cerca de 37 a 40 ms'), l('about 40 to 60 ms', 'cerca de 40 a 60 ms'), l('about 15 to 17 ms', 'cerca de 15 a 17 ms')],
          ['<code>light</code>', '4096 KiB / 1 / 1', l('about 3 to 4 ms', 'cerca de 3 a 4 ms'), l('about 6 to 9 ms', 'cerca de 6 a 9 ms'), l('about 2 ms', 'cerca de 2 ms')],
        ],
      ),
      p(
        `The Node.js columns: <code>@tupik/password</code> ${MEASURED.version} (commit ${commitLink}), measured on ${MEASURED.date} with <code>pnpm bench:password</code>, Node.js ${MEASURED.node}, ${MEASURED.platform}, ${MEASURED.cpu}. CPU time of one hash or one verification at a time, 10th to 90th percentile of 40 samples each. Workers limit <strong>CPU time</strong> per request: 10 ms on the free plan, 30 s by default on paid plans. <code>owasp</code> does not fit the free plan. <code>light</code> does, but each guess against a stolen database is about 10 times cheaper, below the OWASP minimum. Use <code>light</code> only if the plan forces it, then move the target to <code>owasp</code>: <code>needsRehash</code> returns <code>true</code> for the old hashes and upgrades each user at the next login. Rate limit sign-in routes either way.`,
        `As colunas do Node.js: <code>@tupik/password</code> ${MEASURED.version} (commit ${commitLink}), medido em ${MEASURED.date} com <code>pnpm bench:password</code>, Node.js ${MEASURED.node}, ${MEASURED.platform}, ${MEASURED.cpu}. Tempo de CPU de um hash ou uma verificação por vez, do percentil 10 ao 90 de 40 amostras cada. O Workers limita o <strong>tempo de CPU</strong> por requisição: 10 ms no plano grátis, 30 s por padrão nos pagos. O <code>owasp</code> não cabe no plano grátis. O <code>light</code> cabe, mas cada tentativa contra um banco vazado fica cerca de 10 vezes mais barata, abaixo do mínimo da OWASP. Use <code>light</code> só se o plano obrigar e depois troque o alvo para <code>owasp</code>: o <code>needsRehash</code> devolve <code>true</code> para os hashes antigos e atualiza cada usuário no próximo login. Limite a taxa das rotas de login em qualquer caso.`,
      ),
      note(
        'The Worker column was measured on 2026-12-02 on a deployed Worker that installed the published 1.1.0 package, with the CPU time reported by <code>wrangler tail</code>. Each figure is one hash or one verification; a sign-in that hashes and verifies costs about twice as much.',
        'A coluna do Worker foi medida em 2026-12-02 num Worker publicado que instalou o pacote 1.1.0 do npm, com o tempo de CPU informado pelo <code>wrangler tail</code>. Cada número é um hash ou uma verificação; um login que calcula e confere o hash custa cerca do dobro.',
      ),
    ),
    section(
      l('Compatibility', 'Compatibilidade'),
      p(
        'Reads and writes Argon2id v1.3 PHC strings. Hashes from <code>argon2</code>, <code>@node-rs/argon2</code>, <code>argon2-cffi</code> and PHP verify as is. Tested against <code>@node-rs/argon2</code> in both directions, plus the RFC 9106 and reference implementation vectors. <code>argon2idRaw</code> gives the raw RFC 9106 tag for test vectors or key derivation; <code>parsePhc</code> decodes a PHC string or returns <code>undefined</code>.',
        'Lê e grava PHC de Argon2id v1.3. Hashes do <code>argon2</code>, <code>@node-rs/argon2</code>, <code>argon2-cffi</code> e PHP verificam sem conversão. Testado contra o <code>@node-rs/argon2</code> nos dois sentidos, além dos vetores da RFC 9106 e da implementação de referência. O <code>argon2idRaw</code> devolve o hash bruto da RFC 9106 para vetores de teste ou derivação de chave; o <code>parsePhc</code> decodifica um PHC ou devolve <code>undefined</code>.',
      ),
    ),
  ],
};

export const securityPackageGuides: readonly ContentGuide[] = [lintGuide, passwordGuide];
