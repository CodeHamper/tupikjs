import { code, list, p, section, table } from '@site-data/guide-blocks';
import { l } from '@site-data/i18n';
import { c, INSTALL, TITLES, type MiddlewareDoc } from '../shared.js';

const TIMING_CODE = `import { createApp, createModule } from '@tupik/core';
import { timing } from '@tupik/middleware';

const app = createApp();

// «one Server-Timing entry per matched route|uma entrada Server-Timing por rota casada»
app.use(timing({ metric: 'render', description: 'home page' }));

app.register(
  createModule('/api').get('/health', {
    access: 'public',
    handler: () => ({ ok: true }),
  }),
);

const response = await app.fetch(new Request('http://localhost/api/health'));
console.log(response.headers.get('server-timing')); // render;dur=0.2;desc="home page" (varies per request)`;

export const timing: MiddlewareDoc = {
  lead: l(
    'Add one Server-Timing entry with the duration of the matched route, visible in the browser Network panel and in any client that reads the response headers.',
    'Adicione uma entrada Server-Timing com a duração da rota casada, visível no painel Network do navegador e em qualquer cliente que leia os headers da resposta.',
  ),
  sections: [
    section(
      TITLES.what,
      p(
        "<code>timing(options?: TimingOptions): MiddlewareHandler</code>. It reads the clock with <code>performance.now()</code> before <code>next()</code>, waits for the downstream pipeline to settle and writes one entry as <code>metric;dur=&lt;milliseconds&gt;</code> with one decimal. The default metric is <code>app</code>; with <code>description</code> set, the entry ends with <code>;desc=\"...\"</code>. The default response header is <code>server-timing</code>. A value already present on that header is preserved: the new entry is appended after a comma and a space, so a handler or an earlier middleware can publish its own timings.",
        "<code>timing(options?: TimingOptions): MiddlewareHandler</code>. Ele lê o relógio com <code>performance.now()</code> antes de <code>next()</code>, espera o pipeline seguinte terminar e escreve uma entrada como <code>metric;dur=&lt;milissegundos&gt;</code> com uma casa decimal. A métrica padrão é <code>app</code>; com <code>description</code>, a entrada termina em <code>;desc=\"...\"</code>. O header de resposta padrão é <code>server-timing</code>. Um valor já presente nesse header é mantido: a nova entrada é anexada depois de uma vírgula e um espaço, então um handler ou um middleware anterior pode publicar as próprias medições.",
      ),
    ),
    section(
      TITLES.install,
      code(INSTALL, 'terminal'),
      p(
        'Register it with <code>app.use(timing())</code> to cover every route, including module middleware and the handler, or with <code>createModule().use(timing())</code> to start the clock after app middleware. Put it as early as you want to measure. Body parsing, schema validation and <code>preHandler</code> run before middleware, and <code>onSend</code> runs after it, so none of that work is inside the duration. It decorates matched routes only: engine-generated 404, 413 and validation errors never reach it.',
        'Registre com <code>app.use(timing())</code> para cobrir todas as rotas, incluindo middleware de módulo e o handler, ou com <code>createModule().use(timing())</code> para começar o relógio depois dos middlewares do app. Posicione-o conforme o que você quer medir. Leitura de body, validação de schema e <code>preHandler</code> rodam antes do middleware, e <code>onSend</code> roda depois, então nada disso entra na duração. Ele decora só rotas casadas: 404, 413 e erros de validação gerados pelo engine nunca chegam até ele.',
      ),
    ),
    section(TITLES.example, code(TIMING_CODE, 'timing.ts')),
    section(
      TITLES.api,
      table(
        l('timing options', 'opções do timing'),
        [l('Option', 'Opção'), l('Type', 'Tipo'), l('Default / behavior', 'Padrão / comportamento')],
        [
          [c('metric'), c('string'), l('app. Name of the entry; must be a non-empty HTTP token.', 'app. Nome da entrada; precisa ser um token HTTP não vazio.')],
          [
            c('header'),
            c('string'),
            l('server-timing. Response header written; must be a non-empty HTTP token. An existing value is appended, not replaced.', 'server-timing. Header de resposta escrito; precisa ser um token HTTP não vazio. Um valor existente é anexado, não substituído.'),
          ],
          [
            c('description'),
            c('string'),
            l('Absent. Appended as desc="..."; double quotes and backslashes are escaped. Control characters are rejected; a tab is allowed.', 'Ausente. Anexado como desc="..."; aspas duplas e barras invertidas são escapadas. Caracteres de controle são rejeitados; um tab é permitido.'),
          ],
        ],
      ),
      p(
        '<code>interface TimingOptions { metric?, header?, description? }</code>',
        '<code>interface TimingOptions { metric?, header?, description? }</code>',
      ),
    ),
    section(
      TITLES.errors,
      list(
        l('An empty, non-string or non-token <code>metric</code> or <code>header</code> throws <code>TypeError</code> when the factory is called. A non-string <code>description</code>, or one containing a control character (C0 except tab, or DEL), throws too.', 'Um <code>metric</code> ou <code>header</code> vazio, que não seja string ou que não seja token lança <code>TypeError</code> quando a factory é chamada. Uma <code>description</code> que não seja string, ou que contenha um caractere de controle (C0 exceto tab, ou DEL), também lança.'),
        l('A handler that throws is answered by the engine (500): the error bypasses this middleware, so that response carries no <code>server-timing</code> header. Engine-generated 404, 413 and validation responses behave the same way.', 'Um handler que lança é respondido pelo engine (500): o erro passa por fora deste middleware, então essa resposta não leva o header <code>server-timing</code>. Respostas 404, 413 e de validação geradas pelo engine se comportam do mesmo jeito.'),
        l('A raw <code>Response</code> keeps its status, body and other headers; <code>applyHeaders</code> copies it only when its headers are immutable. A status-0 network error response is returned untouched.', 'Uma <code>Response</code> crua mantém status, body e os outros headers; <code>applyHeaders</code> só a copia quando os headers são imutáveis. Uma resposta de erro de rede com status 0 é devolvida intacta.'),
        l('The entry is appended to an existing value on the same header, separated by <code>, </code>; the middleware never replaces what the app already published.', 'A entrada é anexada a um valor existente no mesmo header, separada por <code>, </code>; o middleware nunca substitui o que o app já publicou.'),
        l('The <code>description</code> is sent to every client that reads the response: never put secrets or personal data in it. Quotes and backslashes are escaped; control characters are rejected.', 'A <code>description</code> vai para todo cliente que lê a resposta: nunca coloque segredos ou dados pessoais nela. Aspas e barras invertidas são escapadas; caracteres de controle são rejeitados.'),
        l('The duration is rounded to one decimal of a millisecond, so very fast handlers can read <code>0.0</code>. It is elapsed wall time around <code>next()</code>, not CPU time, and it includes downstream middleware and the handler.', 'A duração é arredondada para uma casa decimal de milissegundo, então handlers muito rápidos podem ler <code>0.0</code>. É o tempo real decorrido ao redor de <code>next()</code>, não tempo de CPU, e inclui o middleware seguinte e o handler.'),
      ),
    ),
    section(
      TITLES.whenNot,
      p(
        "Use it for a coarse, client-visible breakdown of a route, not as your observability system. For spans, trace context, per-middleware timing or metrics aggregated on the server, use <code>@tupik/infra</code>'s runtime tracer (OpenTelemetry) and your own logger. Proxies and CDNs may strip or rewrite response headers, so do not base SLOs or billing on <code>Server-Timing</code>. If you need several phases, register more than one <code>timing()</code> call with distinct metric names, or publish your own entries and let this middleware append its own.",
        "Use para uma visão aproximada, visível ao cliente, de uma rota, e não como seu sistema de observabilidade. Para spans, contexto de trace, tempo por middleware ou métricas agregadas no servidor, use o tracer de runtime do <code>@tupik/infra</code> (OpenTelemetry) e o seu logger. Proxies e CDNs podem remover ou reescrever headers de resposta, então não baseie SLOs nem cobrança em <code>Server-Timing</code>. Se precisar de várias fases, registre mais de uma chamada <code>timing()</code> com métricas distintas, ou publique as próprias entradas e deixe este middleware anexar a dele.",
      ),
    ),
  ],
};
