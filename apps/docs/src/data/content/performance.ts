import { l } from '../i18n';
import { code, list, note, p, section, table, type ContentGuide } from '../guide-blocks';

/** Guia de desempenho (Fase 7). Números de docs/PROGRESS.md, medidos em 2026-12-01 no Node 24.21.0. */

const precompiled = `import Ajv from 'ajv';
import { TypeCompiler } from '@sinclair/typebox/compiler';
import typia from 'typia';
import { createModule } from '@tupik/core';
import { fromAjv, fromTypeBox, fromTypia } from '@tupik/schema';

const item = fromAjv<Item>(new Ajv().compile(itemJsonSchema)); // «or an Ajv standalone module|ou um módulo standalone do Ajv»
const user = fromTypeBox(TypeCompiler.Compile(UserSchema));
const order = fromTypia(typia.createValidate<Order>());

export const items = createModule('/items').post('/', {
  access: 'authenticated',
  schema: { body: item },
  handler: (ctx) => ctx.status(201).json(ctx.body),
});`;

const workers = `import { serve } from '@tupik/node';

serve(app, { port: 3000, workers: 'auto' }); // «or a number|ou um número»`;

export const performanceGuide: ContentGuide = {
  slug: 'performance',
  lead: l(
    'The router costs a fraction of a microsecond per request. The time goes to node:http, the driver and validation. Tupik keeps that path short without changing how you write handlers.',
    'O roteador custa uma fração de microssegundo por requisição. O tempo vai para o node:http, o driver e a validação. O Tupik mantém esse caminho curto sem mudar o jeito de escrever handlers.',
  ),
  sections: [
    section(
      l('What the drivers do for you', 'O que os drivers fazem por você'),
      list(
        l(
          '<strong>No await when nothing waits.</strong> <code>app.handle(request)</code> returns the <code>Response</code> itself when the request has no <code>onRequest</code>, <code>preHandler</code> or <code>onSend</code> hook, no body, and its validators and handler are synchronous. <code>@tupik/node</code> and <code>@tupik/bun</code> call it, so a plain <code>GET</code> costs no extra microtask. <code>app.fetch</code> keeps returning a promise.',
          '<strong>Sem <code>await</code> quando nada espera.</strong> <code>app.handle(request)</code> devolve a própria <code>Response</code> quando a requisição não tem hook <code>onRequest</code>, <code>preHandler</code> ou <code>onSend</code>, não tem corpo e os validadores e o handler são síncronos. O <code>@tupik/node</code> e o <code>@tupik/bun</code> usam esse caminho, então um <code>GET</code> simples não paga microtask extra. <code>app.fetch</code> continua devolvendo promise.',
        ),
        l(
          '<strong>Abort signal on demand (Node).</strong> <code>ctx.req.signal</code> is created the first time you read it. Requests that never read it pay for no <code>AbortController</code>.',
          '<strong>Sinal de abort sob demanda (Node).</strong> <code>ctx.req.signal</code> só é criado na primeira leitura. Quem nunca lê não paga <code>AbortController</code>.',
        ),
        l(
          '<strong>One stream for the body (Node).</strong> The request body is a single web <code>ReadableStream</code> over the socket, with the byte limit (413) counted as data arrives.',
          '<strong>Um stream só para o corpo (Node).</strong> O corpo é um único <code>ReadableStream</code> sobre o socket, com o limite de bytes (413) contado conforme os dados chegam.',
        ),
        l(
          '<strong>Native routes (Bun).</strong> <code>serveBun</code> registers your paths in <code>Bun.serve({ routes })</code> and keeps <code>fetch</code> as the fallback. Hooks, access rules and middleware run as before.',
          '<strong>Rotas nativas (Bun).</strong> O <code>serveBun</code> registra as rotas em <code>Bun.serve({ routes })</code> e mantém o <code>fetch</code> como reserva. Hooks, regras de acesso e middleware continuam iguais.',
        ),
      ),
    ),
    section(
      l('Synchronous validation and precompiled validators', 'Validação síncrona e validadores pré-compilados'),
      p(
        'When every <code>~standard.validate</code> answers synchronously, validation runs without an <code>await</code>. Zod, Valibot and ArkType are already Standard Schema. For validators compiled ahead of time, <code>@tupik/schema</code> has thin adapters that do not depend on the libraries:',
        'Quando todo <code>~standard.validate</code> responde de forma síncrona, a validação roda sem <code>await</code>. Zod, Valibot e ArkType já são Standard Schema. Para validadores compilados antes, o <code>@tupik/schema</code> tem adaptadores finos que não dependem das bibliotecas:',
      ),
      code(precompiled, 'items.ts'),
      p(
        "Any other validator works the same way: return <code>{ value }</code> or <code>{ issues: [{ message, path }] }</code> from <code>'~standard'.validate</code> without a promise.",
        "Qualquer outro validador serve do mesmo jeito: devolva <code>{ value }</code> ou <code>{ issues: [{ message, path }] }</code> do <code>'~standard'.validate</code> sem promise.",
      ),
    ),
    section(
      l('Several cores: workers', 'Vários núcleos: workers'),
      code(workers, 'server.ts'),
      p(
        '<code>serve</code> forks <code>node:cluster</code> workers. Each one runs your entry script again, where the same <code>serve</code> call just listens. On Linux with Node 22.12 or newer, each worker binds its own socket with <code>SO_REUSEPORT</code> and the kernel spreads connections (<code>reusePort: false</code> turns it off). Elsewhere the workers share the cluster socket.',
        'O <code>serve</code> cria workers do <code>node:cluster</code>. Cada um roda de novo o script de entrada, onde a mesma chamada só escuta a porta. No Linux com Node 22.12 ou mais novo, cada worker abre o próprio socket com <code>SO_REUSEPORT</code> e o kernel distribui as conexões (<code>reusePort: false</code> desliga). Fora disso os workers dividem o socket do cluster.',
      ),
      p(
        'A crashed worker is replaced. <code>SIGTERM</code> and <code>SIGINT</code>, or <code>close()</code> on the returned <code>ServeCluster</code>, stop accepting, let in flight requests finish and kill what is left after <code>shutdownTimeout</code> (10 s).',
        'Worker que cai é substituído. <code>SIGTERM</code> e <code>SIGINT</code>, ou <code>close()</code> no <code>ServeCluster</code> devolvido, param de aceitar conexões, deixam as requisições em andamento terminarem e matam o que sobrar depois de <code>shutdownTimeout</code> (10 s).',
      ),
      note(
        'Each worker has its own memory: in memory rate limits, caches and sessions are per process. Use a shared store when the state must be global.',
        'Cada worker tem a sua memória: rate limit, cache e sessão em memória são por processo. Use um store compartilhado quando o estado precisa ser global.',
      ),
    ),
    section(
      l('Measured numbers', 'Números medidos'),
      p(
        'Measured on 2026-12-01, Node.js 24.21.0, on a loaded machine. Absolute numbers depend on the machine; ratios measured in the same window move less. Compare before and after on the same machine.',
        'Medido em 2026-12-01, Node.js 24.21.0, com a máquina carregada. Números absolutos dependem da máquina; razões medidas na mesma janela variam menos. Compare antes e depois na mesma máquina.',
      ),
      table(
        l('Performance measurements', 'Medições de desempenho'),
        [l('Measurement', 'Medição'), l('Result', 'Resultado'), l('Command', 'Comando')],
        [
          [l('GET JSON on Node, before and after Phase 7', 'GET JSON no Node, antes e depois da Fase 7'), l('26.9k to 29.4k req/s', '26,9k para 29,4k req/s'), l('<code>pnpm bench:parity</code> (Tupik row)', '<code>pnpm bench:parity</code> (linha do Tupik)')],
          [l('POST with a validated JSON body', 'POST com corpo JSON validado'), l('9.0k to 12.0k req/s', '9,0k para 12,0k req/s'), l('Phase 7 before/after run, recorded in <code>docs/PROGRESS.md</code>', 'rodada antes/depois da Fase 7, registrada em <code>docs/PROGRESS.md</code>')],
          [l('<code>serve({ workers: 4 })</code>', '<code>serve({ workers: 4 })</code>'), l('about 68k req/s (about 26k with 1 process)', 'cerca de 68k req/s (cerca de 26k com 1 processo)'), l('Phase 7 run, recorded in <code>docs/PROGRESS.md</code>', 'rodada da Fase 7, registrada em <code>docs/PROGRESS.md</code>')],
          [l('Tupik vs Hono on Node (ratio)', 'Tupik vs Hono no Node (razão)'), l('1.00 to 1.07', '1,00 a 1,07'), l('<code>pnpm bench:parity</code>, 3 runs', '<code>pnpm bench:parity</code>, 3 rodadas')],
          [l('Tupik vs raw <code>node:http</code> (ratio)', 'Tupik vs <code>node:http</code> puro (razão)'), l('0.84 to 0.93', '0,84 a 0,93'), l('<code>pnpm bench:parity</code>, 3 runs', '<code>pnpm bench:parity</code>, 3 rodadas')],
        ],
      ),
      p(
        'The minimum ratios are gated in <code>benchmarks/budgets.json</code>: 0.8 against <code>node:http</code>, 0.9 against Hono and 0.75 for Bun against <code>Bun.serve</code>.',
        'As razões mínimas são travadas em <code>benchmarks/budgets.json</code>: 0,8 contra o <code>node:http</code>, 0,9 contra o Hono e 0,75 para o Bun contra o <code>Bun.serve</code>.',
      ),
    ),
    section(
      l('How to measure', 'Como medir'),
      table(
        l('Benchmark commands', 'Comandos de benchmark'),
        [l('Command', 'Comando'), l('What it measures', 'O que mede')],
        [
          ['<code>pnpm bench:parity</code>', l('Tupik on Node vs <code>node:http</code> and Hono, ratio gated in <code>budgets.json</code>.', 'Tupik no Node vs <code>node:http</code> e Hono, razão travada no <code>budgets.json</code>.')],
          ['<code>pnpm bench:parity:bun</code>', l('Tupik on Bun vs <code>Bun.serve</code>.', 'Tupik no Bun vs <code>Bun.serve</code>.')],
          ['<code>pnpm bench:body</code>', l('POST with a JSON body: synchronous vs asynchronous validator.', 'POST com corpo JSON: validador síncrono vs assíncrono.')],
        ],
      ),
    ),
  ],
};
