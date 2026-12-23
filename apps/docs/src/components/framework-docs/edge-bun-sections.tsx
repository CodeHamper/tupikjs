import { l, type Localized } from '@site-data/i18n';

interface WorkerEvent {
  name: string;
  sig: string;
  text: Localized;
}

const workerEvents: readonly WorkerEvent[] = [
  {
    name: 'scheduled',
    sig: '(controller: ScheduledControllerLike, env, ctx)',
    text: l(
      'Cron Triggers. <code>controller.cron</code> and <code>controller.scheduledTime</code> say which trigger fired; <code>noRetry()</code> stops a retry.',
      'Cron Triggers. <code>controller.cron</code> e <code>controller.scheduledTime</code> dizem qual gatilho disparou; <code>noRetry()</code> impede a nova tentativa.',
    ),
  },
  {
    name: 'queue',
    sig: '(batch: MessageBatchLike, env, ctx)',
    text: l(
      'Queues, whole batch: you call <code>ack()</code>, <code>retry()</code>, <code>ackAll()</code> or <code>retryAll()</code> yourself.',
      'Queues, lote inteiro: você chama <code>ack()</code>, <code>retry()</code>, <code>ackAll()</code> ou <code>retryAll()</code>.',
    ),
  },
  {
    name: 'queue',
    sig: '{ message(body, msg, env, ctx), retryDelaySeconds?, onError?(error, { queue, messageId, attempts }) }',
    text: l(
      'Queues, one message at a time: each message is acked when <code>message</code> resolves and retried when it throws, so one bad message never redelivers the whole batch. Without <code>onError</code> the log gets only the error name and the message id, never the body.',
      'Queues, uma mensagem por vez: cada mensagem recebe ack quando <code>message</code> resolve e retry quando lança um erro, então uma mensagem ruim nunca reenvia o lote inteiro. Sem <code>onError</code> o log recebe só o nome do erro e o id da mensagem, nunca o corpo.',
    ),
  },
  {
    name: 'email',
    sig: '(message: ForwardableEmailMessageLike, env, ctx)',
    text: l(
      'Email Routing. <code>from</code>, <code>to</code>, <code>headers</code> and <code>raw</code> describe the message; <code>setReject(reason)</code> and <code>forward(to)</code> decide its fate.',
      'Email Routing. <code>from</code>, <code>to</code>, <code>headers</code> e <code>raw</code> descrevem a mensagem; <code>setReject(reason)</code> e <code>forward(to)</code> decidem o destino.',
    ),
  },
];

export function WorkerEventsList() {
  return (
    <ul>
      {workerEvents.map((event) => (
        <li>
          <code>
            {event.name}
            {event.sig}
          </code>
          : <span lang="en" dangerouslySetInnerHTML={{ __html: event.text.en }} />
          <span lang="pt-BR" dangerouslySetInnerHTML={{ __html: event.text.pt }} />
        </li>
      ))}
    </ul>
  );
}
