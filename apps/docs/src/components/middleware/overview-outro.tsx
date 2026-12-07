import { CodeBlock } from '../shell/CodeBlock.js';
import { T } from '../shell/T.js';
import { full } from './overview-data.js';

export function TogetherSection() {
  return (
    <>
      <h2>
        <T en="The first ten together" pt="Os dez primeiros juntos" />
      </h2>
      <p lang="en">
        One app that uses the first ten middlewares (each SaaS guide has its own example). Order matters: logger and
        helmet wrap the whole app, while cors, rateLimit and compress sit on the API module before its routes.
      </p>
      <p lang="pt-BR">
        Um app que usa os dez primeiros middlewares (cada guia de SaaS tem o próprio exemplo). A ordem importa: logger e
        helmet envolvem o app inteiro, enquanto cors, rateLimit e compress ficam no módulo da API antes das rotas.
      </p>
      <CodeBlock code={full} label="app.ts" />
    </>
  );
}

export function LimitationsSection() {
  return (
    <>
      <h2>
        <T en="Limitations" pt="Limitações" />
      </h2>
      <aside
        class="callout"
        aria-label="Known limitations"
        data-aria-en="Known limitations"
        data-aria-pt="Limitações conhecidas"
      >
        <ul class="docs-guide__points" lang="en">
          <li>
            Module middleware only runs for <strong>matched routes</strong>. A preflight for a module-level cors needs
            an <code>OPTIONS</code> route (for example <code>.options('/*path', ...)</code>);{' '}
            <code>app.use(cors())</code> also sees unmatched requests and answers the preflight on its own.
          </li>
          <li>
            Headers a middleware sets on the context before the handler (cors, rateLimit) are kept when the handler
            throws. Headers added after <code>next()</code> (helmet, timing) are not on the error response, and a 413 or
            a validation 400 comes before the middleware chain. Add those headers in <code>onError</code>/
            <code>onSend</code> if you need them there.
          </li>
          <li>
            logger re-throws handler errors; it logs <code>status: 500</code> even if an <code>onError</code> hook later
            answers differently.
          </li>
        </ul>
        <ul class="docs-guide__points" lang="pt-BR">
          <li>
            Middlewares de módulo só rodam em <strong>rotas casadas</strong>. Um preflight para um cors de módulo
            precisa de uma rota <code>OPTIONS</code> (por exemplo <code>.options('/*path', ...)</code>);{' '}
            <code>app.use(cors())</code> também vê requisições sem rota e responde o preflight sozinho.
          </li>
          <li>
            Headers que um middleware coloca no contexto antes do handler (cors, rateLimit) ficam na resposta quando o
            handler lança. Headers adicionados depois do <code>next()</code> (helmet, timing) não vão na resposta de
            erro, e um 413 ou um 400 de validação vem antes da cadeia de middlewares. Adicione esses headers em{' '}
            <code>onError</code>/<code>onSend</code> se precisar deles ali.
          </li>
          <li>
            logger relança erros do handler; ele loga <code>status: 500</code> mesmo que um hook <code>onError</code>{' '}
            responda outra coisa depois.
          </li>
        </ul>
      </aside>
    </>
  );
}
