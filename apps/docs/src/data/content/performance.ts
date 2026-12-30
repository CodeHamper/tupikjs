import { l } from '../i18n';
import { code, list, note, p, section, table, type ContentGuide } from '../guide-blocks';
import { DRIVERS, MEASURED, ROUTER, commitLink, nanoseconds, thousands } from '../tupik-measurements';
import precompiled from '../snippets/precompiled.fragment.ts?raw';
import workers from '../snippets/performance-workers.fragment.ts?raw';

const { node, workers4 } = DRIVERS;
const getOne = thousands(node.get.reqPerSec);
const postOne = thousands(node.post.reqPerSec);
const getFour = thousands(workers4.get.reqPerSec);
const postFour = thousands(workers4.post.reqPerSec);
const gate = nanoseconds(ROUTER.gateWorst);

/** Guia de desempenho. Os números vêm de data/tupik-measurements.ts. */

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
          '<strong>Sem <code>await</code> quando nada espera.</strong> <code>app.handle(request)</code> devolve a própria <code>Response</code> quando a requisição não tem hook <code>onRequest</code>, <code>preHandler</code> ou <code>onSend</code>, não tem corpo e os validadores e o handler são síncronos. O <code>@tupik/node</code> e o <code>@tupik/bun</code> usam esse caminho, então um <code>GET</code> simples não tem o custo de uma microtask extra. O <code>app.fetch</code> continua devolvendo uma promise.',
        ),
        l(
          '<strong>Abort signal on demand (Node).</strong> <code>ctx.req.signal</code> is created the first time you read it. Requests that never read it never pay for an <code>AbortController</code>.',
          '<strong>Sinal de abort sob demanda (Node).</strong> <code>ctx.req.signal</code> só é criado na primeira leitura. Um handler que não lê o sinal não cria um <code>AbortController</code>.',
        ),
        l(
          '<strong>One stream for the body (Node).</strong> The request body is a single web <code>ReadableStream</code> over the socket, with the byte limit (413) counted as data arrives.',
          '<strong>Um stream só para o corpo (Node).</strong> O corpo é um único <code>ReadableStream</code> sobre o socket, com o limite de bytes (413) contado conforme os dados chegam.',
        ),
        l(
          '<strong>Native routes (Bun).</strong> <code>serveBun</code> registers your paths in <code>Bun.serve({ routes })</code> and keeps <code>fetch</code> as the fallback. Hooks, access rules and middleware run as before.',
          '<strong>Rotas nativas (Bun).</strong> O <code>serveBun</code> registra as rotas em <code>Bun.serve({ routes })</code> e deixa o <code>fetch</code> para as requisições que nenhuma rota atende. Hooks, regras de acesso e middleware continuam iguais.',
        ),
      ),
    ),
    section(
      l('Synchronous validation and precompiled validators', 'Validação síncrona e validadores pré-compilados'),
      p(
        'When every <code>~standard.validate</code> returns synchronously, validation runs without an <code>await</code>. The builders of <code>@tupik/schema/builders</code> always validate synchronously; Zod, Valibot and ArkType are already Standard Schema. For validators compiled ahead of time, <code>@tupik/schema</code> has thin adapters that do not depend on the libraries:',
        'Quando todo <code>~standard.validate</code> devolve de forma síncrona, a validação roda sem <code>await</code>. Os builders do <code>@tupik/schema/builders</code> sempre validam de forma síncrona; Zod, Valibot e ArkType já são Standard Schema. Para validadores compilados com antecedência, o <code>@tupik/schema</code> tem adaptadores enxutos que não dependem das bibliotecas:',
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
        'A crashed worker is replaced. <code>SIGTERM</code> and <code>SIGINT</code>, or <code>close()</code> on the returned <code>ServeCluster</code>, stop accepting, let in-flight requests finish and kill what is left after <code>shutdownTimeout</code> (10 s).',
        'Um worker que cai é substituído. <code>SIGTERM</code> e <code>SIGINT</code>, ou <code>close()</code> no <code>ServeCluster</code> devolvido, param de aceitar conexões, deixam as requisições em andamento terminarem e encerram o que sobrar depois de <code>shutdownTimeout</code> (10 s).',
      ),
      note(
        'Each worker has its own memory: in-memory rate limits, caches and sessions are per process. Use a shared store when the state must be global.',
        'Cada worker tem a sua memória: rate limit, cache e sessão em memória são por processo. Use um store compartilhado quando o estado precisa ser global.',
      ),
    ),
    section(
      l('Measured numbers', 'Números medidos'),
      p(
        `Tupik ${MEASURED.version} (commit ${commitLink}), measured on ${MEASURED.date} with Node.js ${MEASURED.node} on ${MEASURED.platform}, ${MEASURED.cpu}. Each req/s is the mean of ${DRIVERS.rounds} interleaved rounds of autocannon with ${DRIVERS.connections} connections for ${DRIVERS.duration} s. The load generator runs on the same machine and competes for its cores, so compare results only within one run.`,
        `Tupik ${MEASURED.version} (commit ${commitLink}), medido em ${MEASURED.date} com Node.js ${MEASURED.node} em ${MEASURED.platform}, ${MEASURED.cpu}. Cada req/s é a média de ${DRIVERS.rounds} rodadas intercaladas do autocannon com ${DRIVERS.connections} conexões por ${DRIVERS.duration} s. O gerador de carga roda na mesma máquina e disputa os núcleos, então compare resultados só dentro de uma mesma execução.`,
      ),
      table(
        l('Performance measurements', 'Medições de desempenho'),
        [l('Measurement', 'Medição'), l('Result', 'Resultado'), l('Command', 'Comando')],
        [
          [l('<code>GET</code> JSON on Node, 1 process', '<code>GET</code> JSON no Node, 1 processo'), l(`${getOne.en} req/s, p99 ${node.get.p99} ms`, `${getOne.pt} req/s, p99 ${node.get.p99} ms`), '<code>pnpm bench:drivers</code>'],
          [l('<code>POST</code> with a validated JSON body, 1 process', '<code>POST</code> com corpo JSON validado, 1 processo'), l(`${postOne.en} req/s, p99 ${node.post.p99} ms`, `${postOne.pt} req/s, p99 ${node.post.p99} ms`), '<code>pnpm bench:drivers</code>'],
          ['<code>serve({ workers: 4 })</code>', l(`${getFour.en} req/s on the <code>GET</code>, ${postFour.en} on the <code>POST</code>`, `${getFour.pt} req/s no <code>GET</code>, ${postFour.pt} no <code>POST</code>`), '<code>pnpm bench:drivers</code>'],
          [l('Worst <code>RadixRouter.match()</code>', 'Pior <code>RadixRouter.match()</code>'), gate, '<code>pnpm bench:ci</code>'],
        ],
      ),
    ),
    section(
      l('How to measure', 'Como medir'),
      p(
        'The <a href="/benchmarks/">benchmarks page</a> draws these numbers next to the range of their rounds, and compares the build time of Tupik Pages with other tools.',
        'A <a href="/benchmarks/">página de benchmarks</a> mostra estes números com a faixa das rodadas e compara o tempo de build do Tupik Pages com outras ferramentas.',
      ),
      p(
        'Run them in the repository after <code>pnpm build</code>. Each one prints the Tupik versions and the commit it measured.',
        'Rode no repositório depois do <code>pnpm build</code>. Cada um imprime as versões do Tupik e o commit que mediu.',
      ),
      table(
        l('Benchmark commands', 'Comandos de benchmark'),
        [l('Command', 'Comando'), l('What it measures', 'O que mede')],
        [
          ['<code>pnpm bench:ci</code>', l('Worst <code>RadixRouter.match()</code> lookup, gated at 200 ns.', 'Pior lookup do <code>RadixRouter.match()</code>, com limite de 200 ns no CI.')],
          ['<code>pnpm bench:startup</code>', l('Cold <code>import</code> of <code>@tupik/core</code> and a minimal cold start (one route, first <code>app.fetch</code>), best of 7 fresh processes, gated at 40 ms and 80 ms.', '<code>import</code> a frio do <code>@tupik/core</code> e uma partida a frio mínima (uma rota, primeiro <code>app.fetch</code>), melhor de 7 processos novos, com limites de 40 ms e 80 ms no CI.')],
          ['<code>pnpm bench:drivers</code>', l('Requests per second of the same app on <code>@tupik/node</code>, with 1 process and with 4 workers, and on <code>@tupik/uws</code>.', 'Requisições por segundo do mesmo app no <code>@tupik/node</code>, com 1 processo e com 4 workers, e no <code>@tupik/uws</code>.')],
          ['<code>pnpm bench:parity</code>', l('Requests per second of a <code>GET</code> JSON route on Node, with autocannon.', 'Requisições por segundo de uma rota <code>GET</code> JSON no Node, com autocannon.')],
          ['<code>pnpm bench:body</code>', l('POST with a JSON body: synchronous vs asynchronous validator.', 'POST com corpo JSON: validador síncrono vs assíncrono.')],
        ],
      ),
    ),
  ],
};
