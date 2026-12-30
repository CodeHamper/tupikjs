import { l } from '../i18n';
import type { PackageLanding } from './types';

const usage = `import { hashPassword, needsRehash, verifyPassword } from '@tupik/password';
// Cloudflare Workers: import from '@tupik/password/workers' instead

// sign up: a fresh 16-byte salt, OWASP costs by default
const phc = await hashPassword(password);
// $argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>
await db.saveUser({ email, passwordHash: phc });

// sign in: constant-time check against the stored string
if (!(await verifyPassword(user.passwordHash, password))) {
  return ctx.fail('INVALID_CREDENTIALS');
}

// costs changed since this hash was made? upgrade it now
if (needsRehash(user.passwordHash)) {
  await db.updateHash(user.id, await hashPassword(password));
}`;

export const password: PackageLanding = {
  slug: 'password',
  name: '@tupik/password',
  icon: 'lock',
  tagline: l('Argon2id password hashing in WebAssembly, on Workers, Node.js and Bun.', 'Hash de senha Argon2id em WebAssembly, no Workers, Node.js e Bun.'),
  title: l('Argon2id where ', 'Argon2id onde '),
  accent: l('WebCrypto stops.', 'o WebCrypto para.'),
  lead: l(
    'Cloudflare Workers only ship PBKDF2 in WebCrypto. This package brings Argon2id, compiled from Rust to a 34.4 kB WebAssembly module, with one API on every runtime.',
    'No Cloudflare Workers, o WebCrypto só traz PBKDF2. Este pacote traz o Argon2id, compilado de Rust para um módulo WebAssembly de 34,4 kB, com a mesma API em todos os runtimes.',
  ),
  description: l(
    'Argon2id password hashing for Tupik, compiled from Rust to WebAssembly: PHC strings, constant-time verify and needsRehash on Workers, Node.js and Bun.',
    'Hash de senha Argon2id para o Tupik, compilado de Rust para WebAssembly: strings PHC, verificação em tempo constante e needsRehash no Workers, Node.js e Bun.',
  ),
  install: 'npm i @tupik/password',
  docs: { label: l('Read the password docs', 'Ler a documentação'), href: '/docs/password/' },
  facts: [
    { value: l('34.4 kB', '34,4 kB'), label: l('WebAssembly module, 12.9 kB gzip', 'módulo WebAssembly, 12,9 kB com gzip') },
    { value: l('0', '0'), label: l('runtime dependencies', 'dependências em tempo de execução') },
    { value: l('19 MiB', '19 MiB'), label: l('memory per hash by default, 2 passes', 'de memória por hash, por padrão, com 2 passagens') },
    { value: l('3', '3'), label: l('runtimes: Workers, Node.js and Bun', 'runtimes: Workers, Node.js e Bun') },
  ],
  benefits: {
    heading: {
      eyebrow: l('Why this package', 'Por que este pacote'),
      title: l('Password storage without guesswork', 'Senha guardada sem achismo'),
      lead: l('Safe defaults, honest costs and a path to upgrade old hashes.', 'Padrões seguros, custo claro e um caminho para atualizar hashes antigos.'),
    },
    items: [
      {
        id: 'defaults',
        icon: 'shield-check',
        wide: true,
        title: l('OWASP defaults out of the box', 'Padrão OWASP de fábrica'),
        text: l(
          'The `owasp` profile uses Argon2id v1.3 with m=19456 KiB, t=2, p=1, a 16-byte salt from `crypto.getRandomValues` and a 32-byte tag. You call `hashPassword(password)` and store the string.',
          'O perfil `owasp` usa Argon2id v1.3 com m=19456 KiB, t=2, p=1, salt de 16 bytes vindo de `crypto.getRandomValues` e tag de 32 bytes. Você chama `hashPassword(password)` e guarda a string.',
        ),
      },
      {
        id: 'constant-time',
        icon: 'clock',
        title: l('Constant-time verify', 'Verificação em tempo constante'),
        text: l(
          '`verifyPassword` recomputes the tag with the stored costs, capped by `maxMemoryCost`, `maxTimeCost` and `maxParallelism`, and compares it with a loop that always walks the whole tag.',
          'O `verifyPassword` recalcula a tag com os custos guardados, limitados por `maxMemoryCost`, `maxTimeCost` e `maxParallelism`, e compara com um laço que sempre percorre a tag inteira.',
        ),
      },
      {
        id: 'rehash',
        icon: 'refresh',
        title: l('Upgrade on the next login', 'Atualize no próximo login'),
        text: l('`needsRehash` returns `true` when the stored costs or tag length differ from the target, so users move to new costs as they sign in.', 'O `needsRehash` devolve `true` quando os custos ou o tamanho da tag guardados diferem do alvo, então cada usuário passa para os custos novos ao entrar.'),
      },
      {
        id: 'phc',
        icon: 'repeat',
        title: l('Standard PHC strings', 'Strings PHC padrão'),
        text: l('Only Argon2id v1.3 is read and written, in the PHC format other Argon2 libraries in Node.js, Python and PHP produce.', 'Só o Argon2id v1.3 é lido e escrito, no formato PHC que outras bibliotecas Argon2 de Node.js, Python e PHP também geram.'),
      },
      {
        id: 'limits',
        icon: 'alert-triangle',
        title: l('Long inputs cannot burn CPU', 'Entrada longa não queima CPU'),
        text: l(
          'Passwords over `maxPasswordBytes` (1024 by default) make `hashPassword` throw and `verifyPassword` answer `false` without hashing.',
          'Senhas acima de `maxPasswordBytes` (1024 por padrão) fazem o `hashPassword` lançar um erro e o `verifyPassword` devolver `false`, sem calcular o hash.',
        ),
      },
      {
        id: 'pepper',
        icon: 'key',
        title: l('Optional pepper', 'Pepper opcional'),
        text: l('`secret` feeds the Argon2 `K` input. Keep it outside the database and pass the same value to hash and verify.', 'O `secret` alimenta a entrada `K` do Argon2. Guarde fora do banco e passe o mesmo valor para gerar e conferir.'),
      },
      {
        id: 'workers-cpu',
        icon: 'cpu',
        wide: true,
        title: l('Clear about the Workers CPU limit', 'Claro sobre o limite de CPU do Workers'),
        text: l(
          'The free plan allows 10 ms of CPU per request and `owasp` does not fit. The `light` profile (4096 KiB, t=1) does, but it is below the OWASP minimum: use it only when the plan forces it and move up later with `needsRehash`.',
          'O plano gratuito permite 10 ms de CPU por requisição e o `owasp` não cabe. O perfil `light` (4096 KiB, t=1) cabe, mas fica abaixo do mínimo da OWASP. Use-o só quando o plano obrigar, e suba depois com `needsRehash`.',
        ),
      },
      {
        id: 'workers-memory',
        icon: 'alert-triangle',
        wide: true,
        title: l('Mind the Workers memory limit', 'Atenção ao limite de memória do Workers'),
        text: l(
          'A Worker gets 128 MB and the default `maxMemoryCost` is 262144 KiB (256 MiB), so a hostile or corrupted stored hash near that ceiling can exhaust it. When verifying hashes you do not control, pass `{ maxMemoryCost: 65536 }` (64 MiB), which still covers the default of common Argon2 libraries.',
          'Um Worker tem 128 MB e o `maxMemoryCost` padrão é 262144 KiB (256 MiB), então um hash guardado hostil ou corrompido perto desse teto pode esgotá-lo. Ao conferir hashes que você não controla, passe `{ maxMemoryCost: 65536 }` (64 MiB), que ainda cobre o padrão das bibliotecas Argon2 comuns.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('Three functions for the whole flow', 'Três funções para o fluxo inteiro'),
      lead: l('Sign up, sign in and upgrade old hashes with the same import.', 'Cadastro, login e atualização de hashes antigos com o mesmo import.'),
    },
    points: [
      l('Node.js 22.12 or later and Bun load the module from the package on the first call.', 'Node.js 22.12 ou mais novo e Bun carregam o módulo do pacote na primeira chamada.'),
      l('On Workers, `@tupik/password/workers` imports the `.wasm` and calls `initPassword` for you.', 'No Workers, `@tupik/password/workers` importa o `.wasm` e chama o `initPassword` por você.'),
      l('A malformed stored string throws `TypeError`: a storage bug, not a failed login.', 'Uma string guardada malformada lança um `TypeError`: o problema está no armazenamento, não em um login inválido.'),
    ],
    code: usage,
    label: 'auth.ts',
  },
  comparison: {
    heading: {
      eyebrow: l('Compared', 'Comparado'),
      title: l('Hashing options on the edge', 'Opções de hash no edge'),
    },
    columns: ['@tupik/password', 'Native Argon2 addon', 'WebCrypto PBKDF2'],
    rows: [
      { feature: l('Runs on Cloudflare Workers', 'Roda no Cloudflare Workers'), cells: [true, false, true] },
      { feature: l('Memory-hard algorithm', 'Algoritmo que exige memória'), cells: [true, true, false] },
      { feature: l('No native binary to install', 'Sem binário nativo para instalar'), cells: [true, false, true] },
      { feature: l('PHC string with the costs inside', 'String PHC com os custos dentro'), cells: [true, true, false] },
      { feature: l('Speed on Node.js', 'Velocidade no Node.js'), cells: [l('about half of native', 'cerca de metade do nativo'), true, l('depends on iterations', 'depende das iterações')] },
    ],
  },
  cta: {
    title: l('Store passwords the right way on every runtime', 'Guarde senhas do jeito certo em qualquer runtime'),
    lead: l('Install it, hash on sign up and verify on sign in.', 'Instale, gere o hash no cadastro e confira no login.'),
  },
};
