import { l, type Localized } from '@site-data/i18n';
import { DRIVERS, driversMethod, measuredOn, thousands, type DriverResult } from '@site-data/tupik-measurements';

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
  readonly name: Localized;
  readonly result: Localized;
  readonly detail: Localized;
  readonly condition: Localized;
}

const { node, workers4 } = DRIVERS;

const reqPerSec = (result: DriverResult): Localized => {
  const { en, pt } = thousands(result.reqPerSec);
  return l(`${en} req/s`, `${pt} req/s`);
};
/** Range of the rounds and the p99. */
const spread = (result: DriverResult): Localized => {
  const min = thousands(result.min);
  const max = thousands(result.max);
  return l(`rounds from ${min.en} to ${max.en}, p99 ${result.p99} ms`, `rodadas de ${min.pt} a ${max.pt}, p99 ${result.p99} ms`);
};
const condition = l(
  `<code>pnpm bench:drivers</code> · ${driversMethod.en} · ${measuredOn}`,
  `<code>pnpm bench:drivers</code> · ${driversMethod.pt} · ${measuredOn}`,
);

/** Measurements of Tupik itself, with the command and the version measured. */
export const throughput: readonly Throughput[] = [
  { name: l('<code>GET</code> JSON, one process', '<code>GET</code> JSON, um processo'), result: reqPerSec(node.get), detail: spread(node.get), condition },
  {
    name: l('<code>POST</code> with a validated JSON body, one process', '<code>POST</code> com corpo JSON validado, um processo'),
    result: reqPerSec(node.post),
    detail: spread(node.post),
    condition,
  },
  {
    name: l('<code>GET</code> JSON, <code>serve({ workers: 4 })</code>', '<code>GET</code> JSON, <code>serve({ workers: 4 })</code>'),
    result: reqPerSec(workers4.get),
    detail: spread(workers4.get),
    condition,
  },
  {
    name: l('<code>POST</code> with a validated JSON body, <code>serve({ workers: 4 })</code>', '<code>POST</code> com corpo JSON validado, <code>serve({ workers: 4 })</code>'),
    result: reqPerSec(workers4.post),
    detail: spread(workers4.post),
    condition,
  },
];
