import { l, type Localized } from '@site-data/i18n';

/** One labelled value of `upgradeWebSocket` or of a socket handler. */
interface OptionRow {
  readonly name: string;
  readonly value: string;
  readonly text: Localized;
}

/** Options of upgradeWebSocket, checked in packages/node/src/websocket.ts. */
export const webSocketOptions: readonly OptionRow[] = [
  {
    name: 'maxPayload',
    value: '1 MiB',
    text: l(
      'Largest message after joining fragments, checked on each frame header before buffering. Bigger messages close with 1009.',
      'Maior mensagem depois de juntar os fragmentos, conferida no cabeçalho de cada quadro antes de bufferizar. Mensagens maiores fecham com 1009.',
    ),
  },
  {
    name: 'origin',
    value: 'undefined',
    text: l(
      'A list of allowed <code>Origin</code> values (exact match) or a function. Other origins get 403 before the upgrade. Unset means no check: rely on <code>access</code>, <code>SameSite</code> cookies or a token.',
      'Lista de valores <code>Origin</code> permitidos (igualdade exata) ou uma função. Outras origens recebem 403 antes do upgrade. Sem ela não há checagem: conte com o <code>access</code>, cookies <code>SameSite</code> ou um token.',
    ),
  },
  {
    name: 'idleTimeout',
    value: '120 s',
    text: l(
      'A connection with no traffic in either direction for this long closes with 1001; <code>0</code> disables it.',
      'Conexão sem tráfego em nenhum sentido por esse tempo fecha com 1001; <code>0</code> desliga.',
    ),
  },
  {
    name: 'closeTimeout',
    value: '5 s',
    text: l(
      'How long to wait for the client close frame before dropping the socket.',
      'Quanto esperar pelo quadro de fechamento do cliente antes de derrubar o socket.',
    ),
  },
  {
    name: 'protocols',
    value: '[]',
    text: l(
      'Subprotocols the server speaks; the first one the client offers wins (<code>Sec-WebSocket-Protocol</code>).',
      'Subprotocolos que o servidor fala; vence o primeiro que o cliente oferece (<code>Sec-WebSocket-Protocol</code>).',
    ),
  },
];

export const handlerRows: readonly OptionRow[] = [
  { name: 'open', value: '(ws)', text: l('The 101 response is out and the socket is open.', 'A resposta 101 saiu e o socket está aberto.') },
  {
    name: 'message',
    value: '(ws, data)',
    text: l(
      'A complete message: <code>string</code> for text, <code>Uint8Array</code> for binary.',
      'Uma mensagem completa: <code>string</code> para texto, <code>Uint8Array</code> para binário.',
    ),
  },
  {
    name: 'close',
    value: '(ws, code, reason)',
    text: l(
      'Called once when the socket is gone; <code>code</code> is 1006 when no close frame arrived.',
      'Chamado uma vez quando o socket some; <code>code</code> é 1006 quando nenhum quadro de fechamento chegou.',
    ),
  },
  {
    name: 'error',
    value: '(ws, error)',
    text: l(
      'A handler threw and the connection closes with 1011. Default: the driver <code>onError</code>.',
      'Um handler lançou erro e a conexão fecha com 1011. Padrão: o <code>onError</code> do driver.',
    ),
  },
];

/** One row of the throughput table. */
interface Throughput {
  readonly name: string;
  readonly result: string;
  readonly detail: Localized;
  readonly condition: string;
}

/** Measurements of Tupik itself (Phase 7), with command and date. */
export const throughput: readonly Throughput[] = [
  {
    name: 'Tupik, <code>GET /</code> JSON',
    result: '26.9k to 29.4k req/s',
    detail: l('before and after the driver work', 'antes e depois do trabalho no driver'),
    condition: 'Node 24.21.0 · Phase 7 before/after run, autocannon, 8 interleaved rounds · 2026-12-01',
  },
  {
    name: 'Tupik, <code>POST</code> with a validated JSON body',
    result: '9.0k to 12.0k req/s',
    detail: l('before vs after Phase 7 (one body stream)', 'antes vs depois da Fase 7 (um stream de corpo)'),
    condition: 'Node 24.21.0 · Phase 7 before/after run, autocannon, 8 interleaved rounds · 2026-12-01',
  },
  {
    name: '<code>serve({ workers: 4 })</code>',
    result: 'about 68k req/s',
    detail: l('about 26k with one process', 'cerca de 26k com um processo'),
    condition: 'Node 24.21.0 · autocannon on <code>GET /</code> JSON, Linux with <code>SO_REUSEPORT</code> · 2026-12-01',
  },
];
