import { l } from '@site-data/i18n';
import { CodeBlock } from '../../components/shell/CodeBlock.js';
import { T } from '../../components/shell/T.js';
import { P } from '../../components/framework-docs/prose.js';
import { defineFrameworkDocPage } from '../../components/framework-docs/page.js';
import { http, proxy, sse, typed, ws } from '../../components/framework-docs/client-code.js';


export default defineFrameworkDocPage({
  slug: 'client',
  lead: l(
    'The client turns HTTP calls into discriminated results, without generating a separate client codebase.',
    'O cliente transforma chamadas HTTP em resultados discriminados, sem gerar código de cliente separado.',
  ),
  children: (
    <>
      <h2>HTTP</h2>
      <P
        en={
          <>
            <code>createClient({'{ baseUrl }'})</code> exposes <code>get/post/put/patch/delete/head/options</code>. Each
            call resolves (never rejects) to <code>{'{ ok: true, data }'}</code> or{' '}
            <code>{'{ ok: false, kind, error }'}</code>: <code>kind</code> is <code>'problem'</code> (an{' '}
            <code>application/problem+json</code> body typed as <code>Problem</code>), <code>'http'</code> (any other
            error body) or, with no <code>response</code>, <code>'network'</code>, <code>'timeout'</code> and{' '}
            <code>'abort'</code>. <code>signal</code>, <code>timeout</code>, <code>credentials</code>,{' '}
            <code>headers</code> and <code>retry</code> (off by default) are accepted per client and per call.
          </>
        }
        pt={
          <>
            <code>createClient({'{ baseUrl }'})</code> expõe <code>get/post/put/patch/delete/head/options</code>. Cada
            chamada resolve (nunca rejeita) para <code>{'{ ok: true, data }'}</code> ou{' '}
            <code>{'{ ok: false, kind, error }'}</code>: <code>kind</code> é <code>'problem'</code> (corpo{' '}
            <code>application/problem+json</code> tipado como <code>Problem</code>), <code>'http'</code> (outro corpo
            de erro) ou, sem <code>response</code>, <code>'network'</code>, <code>'timeout'</code> e{' '}
            <code>'abort'</code>. <code>signal</code>, <code>timeout</code>, <code>credentials</code>,{' '}
            <code>headers</code> e <code>retry</code> (desligado por padrão) valem por cliente e por chamada.
          </>
        }
      />
      <CodeBlock code={http} label="client.ts" />

      <h2>SSE</h2>
      <P
        en={
          <>
            <code>streamSse(body)</code> is an async generator that follows the <code>text/event-stream</code> format
            (an event without its closing blank line is discarded). <code>connectSse(url, options)</code> opens the
            stream and, with <code>reconnect</code>, reopens it after a drop.
          </>
        }
        pt={
          <>
            <code>streamSse(body)</code> é um async generator que segue o formato <code>text/event-stream</code> (um evento
            sem a linha em branco final é descartado). <code>connectSse(url, options)</code> abre o stream e, com{' '}
            <code>reconnect</code>, o reabre quando a conexão cai.
          </>
        }
      />
      <P
        en={
          <>
            As the WHATWG spec says, a frame with <code>retry:</code> or <code>id:</code> and no <code>data</code>{' '}
            dispatches no event but still applies. <code>streamSse(body, {'{ onControl }'})</code> hands it to{' '}
            <code>onControl</code> as <code>{'{ id?, retry? }'}</code>, and <code>connectSse</code> uses it for the
            reconnect delay and the next <code>Last-Event-ID</code>. A server that sends <code>retry: 3000</code> on
            connect no longer needs <code>reconnect.delayMs</code> to match it.
          </>
        }
        pt={
          <>
            Como manda a especificação WHATWG, um quadro com <code>retry:</code> ou <code>id:</code> e sem{' '}
            <code>data</code> não gera evento, mas ainda é aplicado. <code>streamSse(body, {'{ onControl }'})</code> o entrega ao{' '}
            <code>onControl</code> como <code>{'{ id?, retry? }'}</code>, e o <code>connectSse</code> o usa no
            intervalo de reconexão e no próximo <code>Last-Event-ID</code>. Um servidor que envia{' '}
            <code>retry: 3000</code> ao conectar não exige mais que <code>reconnect.delayMs</code> tenha o mesmo
            valor.
          </>
        }
      />
      <CodeBlock code={sse} label="sse.ts" />

      <h2>WebSocket</h2>
      <P
        en={
          <>
            Uses the global <code>WebSocket</code>; inject another constructor through the <code>WebSocket</code> option.
          </>
        }
        pt={
          <>
            Usa o <code>WebSocket</code> global; injete outro construtor pela opção <code>WebSocket</code>.
          </>
        }
      />
      <CodeBlock code={ws} label="ws.ts" />

      <h2>createRpcProxy</h2>
      <P
        en={
          <>
            <code>rpc.module.method(args)</code> becomes <code>client.request(verb, '/module/method', args)</code>; the
            default verb is POST and <code>withMethod</code> changes the verb of a branch. Segments are URL-encoded;{' '}
            <code>.</code> and <code>..</code> throw.
          </>
        }
        pt={
          <>
            <code>rpc.modulo.metodo(args)</code> vira <code>client.request(verbo, '/modulo/metodo', args)</code>; o
            verbo padrão é POST e <code>withMethod</code> troca o verbo de um ramo. Os segmentos são codificados;{' '}
            <code>.</code> e <code>..</code> lançam um erro.
          </>
        }
      />
      <CodeBlock code={proxy} label="rpc.ts" />

      <h2>
        <T en="Typed client" pt="Cliente tipado" />
      </h2>
      <P
        en={
          <>
            The type of <code>result.data</code> comes from the route type info: when the route declares{' '}
            <code>schema.response</code> for 200 or 201, it is that schema's output (
            <code>~standard.types.output</code>); otherwise it is the handler's return type, or <code>unknown</code> for
            a raw <code>Response</code>. On a <code>kind: 'problem'</code> result, <code>error.code</code> is typed
            with the codes from the route's <code>errors</code> list plus <code>UNAUTHORIZED</code>,{' '}
            <code>FORBIDDEN</code> and <code>NOT_FOUND</code> from the access rule.
          </>
        }
        pt={
          <>
            O tipo de <code>result.data</code> vem da informação de tipo da rota: quando a rota declara{' '}
            <code>schema.response</code> para 200 ou 201, é a saída desse schema (
            <code>~standard.types.output</code>); senão, é o tipo de retorno do handler, ou <code>unknown</code> para
            uma <code>Response</code> crua. Num resultado <code>kind: 'problem'</code>, o <code>error.code</code> é
            tipado com os códigos da lista <code>errors</code> da rota mais <code>UNAUTHORIZED</code>,{' '}
            <code>FORBIDDEN</code> e <code>NOT_FOUND</code> da regra de acesso.
          </>
        }
      />
      <CodeBlock code={typed} label="typed.ts" />
    </>
  ),
});
