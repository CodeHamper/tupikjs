import { l } from '../i18n';
import type { PackageLanding } from './types';

const usage = `import type { ExecutionContextLike } from '@tupik/core';
import { binding, defineEnv, number, oneOf, secret, url, withEnv } from '@tupik/env';
import { app } from './app.js';

// Node.js, Bun: validate before serve, throws one EnvError
const env = defineEnv({
  JWT_SECRET: secret({ minLength: 32 }),
  PUBLIC_URL: url(),
  MODE: oneOf(['development', 'production']),
  PORT: number({ integer: true, default: 3000 }),
}).parse();

console.log(env);
// { JWT_SECRET: '[redacted]', PUBLIC_URL: 'https://...', MODE: 'production', PORT: 3000 }

// Cloudflare Workers: bindings checked by shape, once per isolate
const workerEnv = defineEnv({ JWT_SECRET: secret(), DB: binding.d1(), CACHE: binding.kv() });
export default {
  fetch: withEnv(workerEnv, (request, vars, ctx: ExecutionContextLike) => app.fetch(request, vars, ctx)),
};`;

export const env: PackageLanding = {
  slug: 'env',
  name: '@tupik/env',
  icon: 'key',
  tagline: l('Environment checked at startup: typed, with secrets kept out of logs.', 'Variáveis de ambiente conferidas na inicialização, tipadas e sem segredos nos logs.'),
  title: l('Fail at boot, ', 'Falhe na inicialização, '),
  accent: l('before it reaches production.', 'antes de chegar à produção.'),
  lead: l(
    'Declare every variable and Cloudflare binding once. A missing or wrong value stops the app before the first request, with one error that lists every problem by name. Its messages never show the value, not even when another library\'s schema would quote it.',
    'Declare cada variável e cada binding da Cloudflare uma vez. Um valor faltando ou errado interrompe a aplicação antes da primeira requisição, com um erro único que lista todos os problemas pelo nome. Suas mensagens nunca mostram o valor, nem quando o schema de outra biblioteca o citaria.',
  ),
  description: l(
    'Environment validated at startup for Tupik: typed variables, secrets shown as [redacted] in logs and Cloudflare bindings checked by shape. Zero dependencies.',
    'Ambiente validado na inicialização para o Tupik: variáveis tipadas, segredos como [redacted] nos logs e bindings da Cloudflare conferidos pelo formato. Zero dependências.',
  ),
  install: 'npm i @tupik/env',
  docs: { label: l('Read the env docs', 'Ler a documentação'), href: '/docs/env/' },
  facts: [
    { value: l('0', '0'), label: l('runtime dependencies', 'dependências em tempo de execução') },
    { value: l('6', '6'), label: l('field builders, from string to secret', 'construtores de campo, de string a secret') },
    { value: l('7', '7'), label: l('Cloudflare binding kinds checked', 'tipos de binding da Cloudflare conferidos') },
    { value: l('1', '1'), label: l('error with every problem at once', 'erro com todos os problemas de uma vez') },
  ],
  benefits: {
    heading: {
      eyebrow: l('Why this package', 'Por que este pacote'),
      title: l('Configuration you can trust', 'Configuração em que você pode confiar'),
      lead: l('One declaration gives you validation, types and safe logging.', 'Uma declaração entrega validação, tipos e log seguro.'),
    },
    items: [
      {
        id: 'all-at-once',
        icon: 'check-circle',
        wide: true,
        title: l('Every problem in one error', 'Todos os problemas num erro só'),
        text: l(
          '`parse()` checks every variable before it throws. The `EnvError` lists each key with its reason, so one deploy shows you everything that is missing.',
          'O `parse()` confere todas as variáveis antes de lançar o erro. O `EnvError` lista cada chave com o motivo, então um deploy já mostra tudo o que está faltando.',
        ),
      },
      {
        id: 'secrets',
        icon: 'eye-off',
        title: l('Secrets stay out of logs', 'Segredos fora dos logs'),
        text: l(
          '`JSON.stringify(env)` and `console.log(env)` show secrets as `[redacted]` and bindings as `[binding]`. Reading `env.JWT_SECRET` directly still gives the plain string.',
          '`JSON.stringify(env)` e `console.log(env)` mostram segredos como `[redacted]` e bindings como `[binding]`. Ler `env.JWT_SECRET` diretamente ainda devolve o texto puro.',
        ),
      },
      {
        id: 'types',
        icon: 'code',
        title: l('Types from the declaration', 'Tipos a partir da declaração'),
        text: l('`PORT` is a number, `MODE` is a union of its options. `InferEnv<typeof env>` gives the type to the rest of the app.', '`PORT` é número, `MODE` é a união das opções. `InferEnv<typeof env>` passa o tipo para o resto da aplicação.'),
      },
      {
        id: 'bindings',
        icon: 'cloud',
        title: l('Bindings checked by shape', 'Bindings conferidos pelo formato'),
        text: l(
          'D1, KV, R2, Queue, Durable Object, Rate Limit and Service bindings are checked for their methods. Pass the real type with `binding.d1<D1Database>()`.',
          'Bindings de D1, KV, R2, Queue, Durable Object, Rate Limit e Service são conferidos pelos métodos. Passe o tipo real com `binding.d1<D1Database>()`.',
        ),
      },
      {
        id: 'workers',
        icon: 'shield',
        title: l('Workers never run half configured', 'Worker nunca roda meio configurado'),
        text: l(
          '`withEnv` validates once per isolate. A bad env logs the problems once and answers a generic 500 problem, with no detail in the body.',
          'O `withEnv` valida uma vez por isolate. Um ambiente ruim registra os problemas uma vez e responde com um problem 500 genérico, sem detalhe no corpo.',
        ),
      },
      {
        id: 'standard-schema',
        icon: 'layers',
        title: l('Bring your own schema', 'Use o seu schema'),
        text: l('Any synchronous Standard Schema works as a field, next to the built-in builders.', 'Qualquer Standard Schema síncrono funciona como campo, ao lado dos construtores do pacote.'),
      },
      {
        id: 'runtimes',
        icon: 'server',
        wide: true,
        title: l('One package for every runtime', 'Um pacote para todos os runtimes'),
        text: l(
          'No `node:*` imports. `parse()` reads `process.env`, `Bun.env` or `Deno.env` on its own; on Workers you pass the env object.',
          'Nenhum import `node:*`. O `parse()` lê `process.env`, `Bun.env` ou `Deno.env` sozinho; no Workers você passa o objeto de ambiente.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('Declare once, use everywhere', 'Declare uma vez, use em todo lugar'),
      lead: l('The same declaration covers a Node.js server and a Cloudflare Worker.', 'A mesma declaração serve para um servidor Node.js e para um Worker da Cloudflare.'),
    },
    points: [
      l('`secret()` has no default, so a secret can never ship with a placeholder.', '`secret()` não aceita valor padrão, então um segredo nunca vai para produção com um valor de exemplo.'),
      l('`url()` accepts `http` and `https` by default; `protocols` changes the list.', '`url()` aceita `http` e `https` por padrão; `protocols` muda a lista.'),
      l('`safeParse()` returns the error instead of throwing, for tests and scripts.', '`safeParse()` devolve o erro em vez de lançar um erro, para testes e scripts.'),
    ],
    code: usage,
    label: 'env.ts',
  },
  comparison: {
    heading: {
      eyebrow: l('Compared', 'Comparado'),
      title: l('What reading process.env by hand misses', 'O que ler o process.env à mão deixa passar'),
    },
    columns: ['@tupik/env', 'Reading process.env', 'Generic validator'],
    rows: [
      { feature: l('Fails before the first request', 'Falha antes da primeira requisição'), cells: [true, false, true] },
      { feature: l('Every problem in one error', 'Todos os problemas num erro só'), cells: [true, false, l('depends', 'depende')] },
      { feature: l('Secrets hidden from console.log', 'Segredos escondidos do console.log'), cells: [true, false, false] },
      { feature: l('Cloudflare bindings checked', 'Bindings da Cloudflare conferidos'), cells: [true, false, false] },
      { feature: l('Typed values', 'Valores tipados'), cells: [true, false, true] },
    ],
  },
  cta: {
    title: l('Make a bad deploy fail loudly', 'Faça um deploy com erro falhar logo no início'),
    lead: l('Install it, move your variables into one `defineEnv` and start the app.', 'Instale, leve as variáveis para um `defineEnv` e suba a aplicação.'),
  },
};
