import { l } from '../i18n';
import type { PackageLanding } from './types';

const usage = `import { createLogger, createMemoryStorage, createRuntimeTracer, namespaced } from '@tupik/infra';

// storage: in memory, with a TTL per entry
const sessions = namespaced(createMemoryStorage(), 'session');
await sessions.set('abc', { user: 1 }, { ttlMs: 60_000 });

// logger: one JSON line per call, sensitive keys redacted
const log = createLogger({ level: 'info', base: { service: 'api' } });
log.child({ requestId: 'r1' }).info('login', { password: 'secret', ip: '203.0.113.42' });
// {"level":"info",...,"password":"[redacted]","ip":"203.0.113.0"}

// tracing: a no-op until you pass an OpenTelemetry tracer
const tracer = createRuntimeTracer();
const total = await tracer.span('compute', (span) => {
  span.setAttribute('items', 3);
  return 42;
});`;

export const infra: PackageLanding = {
  slug: 'infra',
  name: '@tupik/infra',
  icon: 'server',
  tagline: l('Storage, JSON logging and tracing that run on any runtime.', 'Armazenamento, log em JSON e tracing que rodam em qualquer runtime.'),
  title: l('Production basics, ', 'O básico de produção, '),
  accent: l('without the weight.', 'sem o peso.'),
  lead: l(
    'A key/value storage interface with TTL, a structured JSON logger that redacts secrets and masks IPs, and OpenTelemetry tracing that costs nothing until you turn it on.',
    'Uma interface de armazenamento chave/valor com TTL, um logger JSON que esconde segredos e mascara IPs, e tracing OpenTelemetry que não custa nada até você o ativar.',
  ),
  description: l(
    'Production building blocks for Tupik: pluggable storage with TTL, a structured JSON logger with redaction and duck-typed OpenTelemetry tracing. Zero dependencies.',
    'Blocos de produção para o Tupik: armazenamento plugável com TTL, logger JSON estruturado com redação e tracing OpenTelemetry por duck typing. Zero dependências.',
  ),
  install: 'npm i @tupik/infra',
  docs: { label: l('Read the infra docs', 'Ler a documentação'), href: '/docs/infra/' },
  facts: [
    { value: l('0', '0'), label: l('runtime dependencies', 'dependências em tempo de execução') },
    { value: l('12', '12'), label: l('keys redacted by default, at any depth', 'chaves escondidas por padrão, em qualquer nível') },
    { value: l('/24', '/24'), label: l('IPv4 mask in logs, /48 for IPv6', 'máscara de IPv4 nos logs, /48 no IPv6') },
    { value: l('0', '0'), label: l('node:* imports, so it runs on any runtime', 'imports node:*, então roda em qualquer runtime') },
  ],
  benefits: {
    heading: {
      eyebrow: l('Why this package', 'Por que este pacote'),
      title: l('Small pieces you would write anyway', 'Peças pequenas que você escreveria de qualquer jeito'),
      lead: l('Written once, tested, and safe by default.', 'Escritas uma vez, testadas e seguras por padrão.'),
    },
    items: [
      {
        id: 'redaction',
        icon: 'eye-off',
        wide: true,
        title: l('Logs that do not leak', 'Logs que não vazam'),
        text: l(
          '`authorization`, `cookie`, `password`, `token`, `secret`, `cpf` and the other default keys become `[redacted]` at any depth, and so do `pwd`, `pin`, `cvv` and `otp` as whole words of a key. The password of a `scheme://user:password@host` URL is masked in any string. Add your own with `redact`.',
          '`authorization`, `cookie`, `password`, `token`, `secret`, `cpf` e as outras chaves padrão viram `[redacted]` em qualquer nível, e `pwd`, `pin`, `cvv` e `otp` também, quando são palavras inteiras da chave. A senha de uma URL `scheme://usuario:senha@host` é mascarada em qualquer texto. Acrescente as suas com `redact`.',
        ),
      },
      {
        id: 'ip',
        icon: 'map-pin',
        title: l('IPs masked by default', 'IPs mascarados por padrão'),
        text: l('Values under `ip`, `x-forwarded-for`, `x-real-ip` and `cf-connecting-ip` keep only the network part.', 'Valores em `ip`, `x-forwarded-for`, `x-real-ip` e `cf-connecting-ip` mantêm só a parte da rede.'),
      },
      {
        id: 'safe-logger',
        icon: 'shield',
        title: l('A logger that never crashes the app', 'Um logger que não derruba o app'),
        text: l('Cycles become `[circular]`, deep values `[truncated]`, and bigints become strings. If the clock or the sink fails, the error is ignored.', 'Ciclos viram `[circular]`, valores profundos viram `[truncated]` e bigints viram string. Se o relógio ou o sink falharem, o erro é ignorado.'),
      },
      {
        id: 'storage',
        icon: 'database',
        title: l('Storage in memory, behind an interface', 'Armazenamento em memória, atrás de uma interface'),
        text: l('One `Storage` interface with `get`, `set` with `ttlMs`, `delete` and `clear`. The package has the memory version; another backend is a class you write.', 'Uma interface `Storage` com `get`, `set` com `ttlMs`, `delete` e `clear`. O pacote traz a versão em memória; outro backend é uma classe que você escreve.'),
      },
      {
        id: 'namespaces',
        icon: 'folder',
        title: l('Namespaces on any store', 'Namespaces em qualquer armazenamento'),
        text: l('`namespaced(storage, \'session\')` stores keys as `session:<key>`, so sessions and caches share one backend.', '`namespaced(storage, \'session\')` grava as chaves como `session:<chave>`, então sessões e caches dividem o mesmo backend.'),
      },
      {
        id: 'trace-context',
        icon: 'link',
        title: l('W3C Trace Context', 'W3C Trace Context'),
        text: l('`parseTraceparent` and `formatTraceparent` carry the trace in and out of each request.', '`parseTraceparent` e `formatTraceparent` levam o trace para dentro e para fora de cada requisição.'),
      },
      {
        id: 'tracing',
        icon: 'activity',
        wide: true,
        title: l('Tracing without a hard dependency', 'Tracing sem dependência fixa'),
        text: l(
          'Pass `trace.getTracer(\'api\')` from `@opentelemetry/api` and spans are recorded. Leave it out and every span is a no-op. `createAttributeRedactor` hides the field paths you mark `sensitive`, such as the `pii` fields of a route.',
          'Passe `trace.getTracer(\'api\')` do `@opentelemetry/api` e os spans são registrados. Sem ele, todo span é no-op. O `createAttributeRedactor` esconde os campos que você marca em `sensitive`, como os campos `pii` de uma rota.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('Three tools, one import', 'Três ferramentas, um import'),
      lead: l('Each piece works alone; use only what the app needs.', 'Cada peça funciona sozinha; use só o que o app precisa.'),
    },
    points: [
      l('`log.child(bindings)` adds request fields to every line after it.', '`log.child(bindings)` acrescenta campos da requisição a todas as linhas seguintes.'),
      l('`errorDetail` chooses how much of an `Error` reaches the log: name, message or stack.', '`errorDetail` escolhe quanto de um `Error` chega ao log: nome, mensagem ou stack.'),
      l('`createMemoryStorage({ now })` takes a clock, so TTL is testable without timers.', '`createMemoryStorage({ now })` recebe um relógio, então o TTL é testável sem timers.'),
    ],
    code: usage,
    label: 'server.ts',
  },
  cta: {
    title: l('Ship with logs you can share', 'Publique com logs que você pode compartilhar'),
    lead: l('Install it, create one logger and keep secrets out from the first line.', 'Instale, crie um logger e mantenha os segredos fora desde a primeira linha.'),
  },
};
