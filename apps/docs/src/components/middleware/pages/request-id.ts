import { code, list, p, section, table } from '@site-data/guide-blocks';
import { l } from '@site-data/i18n';
import { c, INSTALL, TITLES, type MiddlewareDoc } from '../shared.js';

const REQUEST_ID_CODE = `import { createApp, createModule } from '@tupik/core';
import { requestId } from '@tupik/middleware';

const app = createApp();

// «reuse a safe incoming id; anything else is regenerated|reuse um id de entrada seguro; qualquer outra coisa é regenerada»
app.use(requestId({ header: 'x-request-id', trustIncoming: true }));

app.register(
  createModule('/api').get('/orders/:id', {
    access: 'public',
    handler: (ctx) => ({
      id: ctx.params.id,
      requestId: ctx.rawStore.get('requestId'), // «same id as the response header|mesmo id do header de resposta»
    }),
  }),
);

const response = await app.fetch(
  new Request('http://localhost/api/orders/42', {
    headers: { 'x-request-id': 'edge-9f2c4a' },
  }),
);

console.log(response.headers.get('x-request-id')); // edge-9f2c4a`;

export const requestId: MiddlewareDoc = {
  lead: l(
    'Give every matched request one correlation id: echo it on a response header and expose it to handlers through ctx.rawStore.',
    'Dê a cada requisição casada um id de correlação: ecoe em um header de resposta e exponha aos handlers via ctx.rawStore.',
  ),
  sections: [
    section(
      TITLES.what,
      p(
        `<code>requestId(options?: RequestIdOptions): MiddlewareHandler</code>. It chooses one id per request and always stores it at <code>ctx.rawStore.get('requestId')</code>. Unless <code>expose</code> is false, the same value is set on the response header (default <code>x-request-id</code>). The default generator is <code>globalThis.crypto.randomUUID()</code>. With <code>trustIncoming: true</code>, an incoming value is reused only when it matches <code>^[A-Za-z0-9._~-]{1,128}$</code>; a longer or unsafe value is replaced by a generated id.`,
        `<code>requestId(options?: RequestIdOptions): MiddlewareHandler</code>. Ele escolhe um id por requisição e sempre o guarda em <code>ctx.rawStore.get('requestId')</code>. A menos que <code>expose</code> seja false, o mesmo valor é definido no header de resposta (padrão <code>x-request-id</code>). O gerador padrão é <code>globalThis.crypto.randomUUID()</code>. Com <code>trustIncoming: true</code>, um valor de entrada só é reusado quando casa com <code>^[A-Za-z0-9._~-]{1,128}$</code>; um valor maior ou inseguro é trocado por um id gerado.`,
      ),
    ),
    section(
      TITLES.install,
      code(INSTALL, 'terminal'),
      p(
        'Register it early with <code>app.use(requestId())</code>, before logger, other middleware and routes: handlers and later middleware can then read the same value from <code>ctx.rawStore</code>. Only enable <code>trustIncoming</code> behind a proxy or edge that strips or overwrites the header. Middleware runs on matched routes only, so engine-generated 404, 413 and validation errors do not receive an id.',
        'Registre cedo com <code>app.use(requestId())</code>, antes do logger, de outros middlewares e das rotas: handlers e middlewares seguintes passam a ler o mesmo valor em <code>ctx.rawStore</code>. Só ligue <code>trustIncoming</code> atrás de um proxy ou edge que remova ou sobrescreva o header. Middlewares só rodam em rotas casadas, então 404, 413 e erros de validação gerados pelo engine não recebem id.',
      ),
    ),
    section(TITLES.example, code(REQUEST_ID_CODE, 'request-id.ts')),
    section(
      TITLES.api,
      table(
        l('requestId options', 'opções do requestId'),
        [l('Option', 'Opção'), l('Type', 'Tipo'), l('Default / behavior', 'Padrão / comportamento')],
        [
          [
            c('header'),
            c('string'),
            l('x-request-id. Read only when trustIncoming is on; always written when expose is true.', 'x-request-id. Lido só quando trustIncoming está ligado; sempre escrito quando expose é true.'),
          ],
          [
            c('generator'),
            c('() => string'),
            l('globalThis.crypto.randomUUID(). Called when the incoming value is absent, untrusted or unsafe.', 'globalThis.crypto.randomUUID(). Chamado quando o valor de entrada está ausente, não é confiável ou é inseguro.'),
          ],
          [
            c('trustIncoming'),
            c('boolean'),
            l('false. true reuses an incoming header value that matches the safe-id pattern.', 'false. true reusa um valor de header de entrada que casa com o padrão de id seguro.'),
          ],
          [
            c('expose'),
            c('boolean'),
            l('true. false keeps the id in rawStore without touching the response.', 'true. false mantém o id no rawStore sem tocar na resposta.'),
          ],
        ],
      ),
      p(
        '<code>interface RequestIdOptions { header?, generator?, trustIncoming?, expose? }</code>',
        '<code>interface RequestIdOptions { header?, generator?, trustIncoming?, expose? }</code>',
      ),
    ),
    section(
      TITLES.errors,
      list(
        l('An empty, whitespace-bearing or non-token <code>header</code>, and a <code>generator</code> that is not a function, throw <code>TypeError</code> when the factory is called.', 'Um <code>header</code> vazio, com espaços ou que não seja um token, e um <code>generator</code> que não seja função lançam <code>TypeError</code> quando a factory é chamada.'),
        l('Trusted values are capped at 128 characters and limited to <code>A-Z a-z 0-9 . _ ~ -</code>; anything else is regenerated, so an unsafe incoming value never becomes the id written to the configured response header or <code>ctx.rawStore</code>.', 'Valores confiáveis são limitados a 128 caracteres e a <code>A-Z a-z 0-9 . _ ~ -</code>; qualquer outra coisa é regenerada, então um valor de entrada inseguro nunca se torna o id escrito no header de resposta configurado nem no <code>ctx.rawStore</code>.'),
        l('The middleware trusts an incoming header when <code>trustIncoming</code> is on: the edge must strip or overwrite it, or a client can choose its own id.', 'O middleware confia em um header de entrada quando <code>trustIncoming</code> está ligado: o edge precisa remover ou sobrescrever o header, senão o cliente escolhe o próprio id.'),
        l('It never logs and never removes the raw request header: the incoming <code>x-request-id</code> stays visible to handlers and to <code>logger({ includeHeaders: true })</code> unless the edge strips or overwrites it.', 'Ele nunca loga nem remove o header bruto da requisição: o <code>x-request-id</code> de entrada continua visível aos handlers e ao <code>logger({ includeHeaders: true })</code> a menos que o edge o remova ou sobrescreva.'),
        l("A raw <code>Response</code> has its header forced (an existing value for the chosen header is replaced); <code>expose: false</code> leaves only <code>ctx.rawStore</code>.", 'Uma <code>Response</code> crua tem o header forçado (um valor existente para o header escolhido é substituído); <code>expose: false</code> deixa só o <code>ctx.rawStore</code>.'),
        l('A status-0 network-error response (for example <code>Response.error()</code>) is returned untouched: it cannot carry the response header.', 'Uma resposta de erro de rede com status 0 (por exemplo <code>Response.error()</code>) é devolvida intacta: ela não pode carregar o header de resposta.'),
        l('It decorates matched routes only: engine-generated 404, 413 and validation errors keep no request id.', 'Ele decora só rotas casadas: 404, 413 e erros de validação gerados pelo engine ficam sem id de requisição.'),
        l('A generated value that is not a string or does not match the safe-id pattern falls back to a UUID.', 'Um valor gerado que não seja string, ou que não case com o padrão de id seguro, é trocado por um UUID.'),
        l('Generated ids need <code>globalThis.crypto.randomUUID()</code>; provide a <code>generator</code> on a runtime without WebCrypto.', 'Ids gerados precisam de <code>globalThis.crypto.randomUUID()</code>; forneça um <code>generator</code> em um runtime sem WebCrypto.'),
      ),
    ),
    section(
      TITLES.whenNot,
      p(
        "Skip it when a gateway already assigns an id and you only need to read it in the handler. Do not treat the id as authentication, tenant identity or proof of origin: with <code>trustIncoming</code> on, any client can send it unless the edge replaces it. For timing spans and trace context, use <code>@tupik/infra</code>'s runtime tracer instead.",
        "Dispense quando um gateway já atribui um id e você só precisa lê-lo no handler. Não trate o id como autenticação, identidade de tenant ou prova de origem: com <code>trustIncoming</code> ligado, qualquer cliente pode enviá-lo a menos que o edge o substitua. Para spans e contexto de trace, use o tracer de runtime do <code>@tupik/infra</code>.",
      ),
    ),
  ],
};
