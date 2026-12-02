import { code, list, note, p, section, table, type ContentGuide } from '../guide-blocks';
import { l } from '../i18n';

/** Guias de @tupik/lint e @tupik/password. Conferidos contra packages/lint/src, packages/password (src, workers.mjs, package.json) e os READMEs. */

const lintCli = `npm install -D @tupik/lint
npx tupik-lint src
npx tupik-lint src --format sarif --output tupik-lint.sarif   # «GitHub code scanning|code scanning do GitHub»`;

const lintExample = `// «reported: any signed-in user reads any document|reportado: qualquer usuário logado lê qualquer documento»
.get('/:id', { access: 'authenticated', handler: (ctx) => db.select().from(docs).where(eq(docs.id, ctx.params.id)) })

// «fixed: the owner rule|corrigido: a regra de dono»
.get('/:id', { access: { owner: (ctx) => ownerOf(ctx.params.id) }, handler: (ctx) => loadDoc(ctx.params.id) })

// «fixed: the owner in the same filter|corrigido: o dono no mesmo filtro»
.get('/:id', {
  access: 'authenticated',
  handler: (ctx) =>
    db.select({ id: docs.id, title: docs.title }).from(docs)
      .where(and(eq(docs.id, ctx.params.id), eq(docs.ownerId, ctx.principal.id))),
})`;

const lintConfig = `{
  "rules": { "tupik/no-raw-row-response": "off" },
  "ignore": ["**/__tests__/**"]
}`;

const lintApi = `import { lintFiles, lintSource } from '@tupik/lint';

const diagnostics = lintSource(source, { filename: 'routes.ts', config: { rules: { 'tupik/no-raw-row-response': 'off' } } });
const { errorCount, warningCount } = await lintFiles(['src'], { cwd: process.cwd() });`;

const passwordCode = `import { hashPassword, needsRehash, verifyPassword } from '@tupik/password';

const phc = await hashPassword(password); // $argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>
const ok = await verifyPassword(user.passwordHash, password); // «constant time|tempo constante»
if (ok && needsRehash(user.passwordHash)) await saveHash(user.id, await hashPassword(password));`;

const workersCode = `// «Cloudflare Workers: this entry imports the .wasm and initializes it|Cloudflare Workers: esta entrada importa o .wasm e o inicializa»
import { hashPassword, verifyPassword } from '@tupik/password/workers';

// «manual form|forma manual»
import wasm from '@tupik/password/argon2.wasm';
import { initPassword } from '@tupik/password';
await initPassword(wasm);`;

const lintGuide: ContentGuide = {
  slug: 'lint',
  lead: l(
    'Static analysis of route handlers on the Oxc parser. It catches lookups by id without the owner (BOLA), raw rows sent to the client, request data in logs and hardcoded secrets.',
    'Análise estática dos handlers de rota com o parser Oxc. Pega consulta por id sem o dono (BOLA), linha crua enviada ao cliente, dado da requisição no log e segredo escrito no código.',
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
      table(
        l('Lint rules', 'Regras do lint'),
        [l('Rule', 'Regra'), l('Default', 'Padrão'), l('Catches', 'O que pega')],
        [
          ['<code>tupik/no-unscoped-lookup</code>', 'warn', l('Lookup by a route param (Drizzle <code>where</code>, D1 <code>bind</code>, Prisma finders, <code>query</code>, <code>sql</code> templates) without owner, tenant or principal in the same filter and without <code>access: { owner }</code>.', 'Consulta por param da rota (Drizzle <code>where</code>, D1 <code>bind</code>, Prisma, <code>query</code>, template <code>sql</code>) sem dono, tenant ou principal no mesmo filtro e sem <code>access: { owner }</code>.')],
          ['<code>tupik/no-raw-row-response</code>', 'warn', l('Handler returns <code>SELECT *</code>, <code>select()</code> or <code>returning()</code> without columns, Prisma without <code>select</code>. Skipped when the route declares <code>schema.response</code>.', 'Handler devolve <code>SELECT *</code>, <code>select()</code> ou <code>returning()</code> sem colunas, Prisma sem <code>select</code>. Ignorado quando a rota declara <code>schema.response</code>.')],
          ['<code>tupik/no-log-request-data</code>', 'warn', l('<code>console</code> or <code>logger</code> with <code>ctx.body</code>, request headers, <code>authorization</code> or <code>cookie</code> values, tokens or passwords.', '<code>console</code> ou <code>logger</code> com <code>ctx.body</code>, headers da requisição, valor de <code>authorization</code> ou <code>cookie</code>, token ou senha.')],
          ['<code>tupik/no-hardcoded-secret</code>', 'error', l('Known key formats (Stripe, GitHub, AWS, Slack, Google, OpenAI and Anthropic, PEM, JWT) anywhere; random values in names like <code>secret</code>, <code>token</code>, <code>apiKey</code>, <code>password</code>.', 'Formatos conhecidos de chave (Stripe, GitHub, AWS, Slack, Google, OpenAI e Anthropic, PEM, JWT) em qualquer lugar; valor aleatório em nomes como <code>secret</code>, <code>token</code>, <code>apiKey</code>, <code>password</code>.')],
        ],
      ),
      code(lintExample, 'notes.ts'),
    ),
    section(
      l('Configuration and API', 'Configuração e API'),
      p(
        '<code>tupik-lint.config.json</code> in the working directory (or <code>--config &lt;file&gt;</code>), else the <code>tupikLint</code> field of <code>package.json</code>. Severities: <code>off</code>, <code>warn</code>, <code>error</code>.',
        '<code>tupik-lint.config.json</code> no diretório de trabalho (ou <code>--config &lt;arquivo&gt;</code>), senão o campo <code>tupikLint</code> do <code>package.json</code>. Gravidades: <code>off</code>, <code>warn</code>, <code>error</code>.',
      ),
      code(lintConfig, 'tupik-lint.config.json'),
      code(lintApi, 'lint.ts'),
    ),
    section(
      l('Limits', 'Limites'),
      list(
        l('The analysis is syntactic and per file. A lookup inside a repository function in another file is not followed.', 'A análise é sintática e por arquivo. Consulta escondida numa função de repositório em outro arquivo não é seguida.'),
        l('Treat findings as review prompts. The runtime guarantee is <code>access: { owner }</code>.', 'Trate os achados como pontos de revisão. A garantia em execução é o <code>access: { owner }</code>.'),
        l('Test fixtures with fake tokens show up in <code>no-hardcoded-secret</code>: ignore them in the config.', 'Fixtures de teste com token falso aparecem no <code>no-hardcoded-secret</code>: ignore-as na configuração.'),
      ),
    ),
  ],
};

const passwordGuide: ContentGuide = {
  slug: 'password',
  lead: l(
    'Cloudflare Workers only ship PBKDF2 in WebCrypto. @tupik/password brings Argon2id (RFC 9106), the algorithm OWASP recommends, as a 34.4 kB WebAssembly module (12.9 kB gzip) with no JS glue and no runtime dependencies.',
    'O Cloudflare Workers só tem PBKDF2 no WebCrypto. O @tupik/password traz o Argon2id (RFC 9106), o algoritmo que a OWASP recomenda, num módulo WebAssembly de 34,4 kB (12,9 kB com gzip), sem código de cola em JS e sem dependências.',
  ),
  sections: [
    section(
      l('Hash and verify', 'Gerar e conferir'),
      code('npm install @tupik/password', 'terminal'),
      code(passwordCode, 'login.ts'),
      p(
        '<code>verifyPassword</code> answers <code>false</code> for a wrong password and throws <code>TypeError</code> for a malformed PHC string: that is a storage bug, not a failed login. <code>needsRehash</code> is <code>true</code> when the stored costs or tag length differ from the target.',
        'O <code>verifyPassword</code> responde <code>false</code> para senha errada e lança <code>TypeError</code> para um PHC malformado: é defeito no armazenamento, não login errado. O <code>needsRehash</code> é <code>true</code> quando os custos ou o tamanho do hash guardados diferem do alvo.',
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
        '<code>profile</code> (<code>owasp</code> by default, or <code>light</code>), <code>memoryCost</code> (KiB), <code>timeCost</code>, <code>parallelism</code>, <code>hashLength</code> (32), <code>saltLength</code> (16), <code>secret</code> (a pepper kept outside the database), <code>maxPasswordBytes</code> (1024: a longer password throws on hash and returns <code>false</code> on verify, so a huge "password" cannot burn CPU) and <code>normalize: \'NFC\'</code> (off by default for compatibility; use the same value on both sides).',
        '<code>profile</code> (<code>owasp</code> por padrão, ou <code>light</code>), <code>memoryCost</code> (KiB), <code>timeCost</code>, <code>parallelism</code>, <code>hashLength</code> (32), <code>saltLength</code> (16), <code>secret</code> (pepper guardado fora do banco), <code>maxPasswordBytes</code> (1024: senha maior lança erro no hash e devolve <code>false</code> na verificação, então uma "senha" enorme não gasta CPU) e <code>normalize: \'NFC\'</code> (desligado por padrão para manter compatibilidade; use o mesmo valor nos dois lados).',
      ),
    ),
    section(
      l('Cost and the Workers CPU limit', 'Custo e o limite de CPU do Workers'),
      table(
        l('Hash cost per profile', 'Custo do hash por perfil'),
        [l('Profile', 'Perfil'), l('m / t / p', 'm / t / p'), l('WASM (Node.js 24)', 'WASM (Node.js 24)'), l('WASM (Cloudflare Worker)', 'WASM (Cloudflare Worker)'), l('Native @node-rs/argon2', 'Nativo @node-rs/argon2')],
        [
          ['<code>owasp</code>', '19456 KiB / 2 / 1', l('about 40 to 55 ms', 'cerca de 40 a 55 ms'), l('about 40 to 60 ms', 'cerca de 40 a 60 ms'), l('about 25 ms', 'cerca de 25 ms')],
          ['<code>light</code>', '4096 KiB / 1 / 1', l('about 4 to 6 ms', 'cerca de 4 a 6 ms'), l('about 6 to 9 ms', 'cerca de 6 a 9 ms'), l('about 2 ms', 'cerca de 2 ms')],
        ],
      ),
      p(
        'Measured on 2026-12-01, Node.js 24.21.0, x86-64, one hash at a time, on a loaded machine: read the numbers as ranges. Workers bill <strong>CPU time</strong> per request: 10 ms on the free plan, 30 s by default on paid plans. <code>owasp</code> does not fit the free plan. <code>light</code> does, but each guess against a stolen database is about 10 times cheaper, below the OWASP minimum. Use <code>light</code> only if the plan forces it, then move the target to <code>owasp</code>: <code>needsRehash</code> returns <code>true</code> for the old hashes and upgrades each user at the next login. Rate limit sign-in routes either way.',
        'Medido em 2026-12-01, Node.js 24.21.0, x86-64, um hash por vez, com a máquina carregada: leia os números como faixas. O Workers cobra <strong>tempo de CPU</strong> por requisição: 10 ms no plano grátis, 30 s por padrão nos pagos. O <code>owasp</code> não cabe no plano grátis. O <code>light</code> cabe, mas cada tentativa contra um banco vazado fica cerca de 10 vezes mais barata, abaixo do mínimo da OWASP. Use <code>light</code> só se o plano obrigar e depois troque o alvo para <code>owasp</code>: o <code>needsRehash</code> devolve <code>true</code> para os hashes antigos e atualiza cada usuário no próximo login. Limite a taxa das rotas de login em qualquer caso.',
      ),
      note(
        'The Worker column was measured on 2026-12-02 on a deployed Worker that installed the published 1.1.0 package, with the CPU time reported by <code>wrangler tail</code>. Each figure is one hash or one verification; a sign-in that hashes and verifies costs about twice as much.',
        'A coluna do Worker foi medida em 2026-12-02 num Worker publicado que instalou o pacote 1.1.0 do npm, com o tempo de CPU informado pelo <code>wrangler tail</code>. Cada número é um hash ou uma verificação; um login que gera e confere o hash custa cerca do dobro.',
      ),
    ),
    section(
      l('Compatibility', 'Compatibilidade'),
      p(
        'Reads and writes Argon2id v1.3 PHC strings. Hashes from <code>argon2</code>, <code>@node-rs/argon2</code>, <code>argon2-cffi</code> and PHP verify as is. Tested against <code>@node-rs/argon2</code> in both directions, plus the RFC 9106 and reference implementation vectors. <code>argon2idRaw</code> gives the raw RFC 9106 tag for test vectors or key derivation; <code>parsePhc</code> decodes a PHC string or returns <code>undefined</code>.',
        'Lê e grava PHC de Argon2id v1.3. Hashes do <code>argon2</code>, <code>@node-rs/argon2</code>, <code>argon2-cffi</code> e PHP verificam sem conversão. Testado contra o <code>@node-rs/argon2</code> nos dois sentidos, além dos vetores da RFC 9106 e da implementação de referência. O <code>argon2idRaw</code> devolve o hash cru da RFC 9106 para vetores de teste ou derivação de chave; o <code>parsePhc</code> decodifica um PHC ou devolve <code>undefined</code>.',
      ),
    ),
  ],
};

export const securityPackageGuides: readonly ContentGuide[] = [lintGuide, passwordGuide];
