import { CodeBlock } from '../../components/shell/CodeBlock.js';
import { T } from '../../components/shell/T.js';
import { Points } from './prose.js';
import { together } from './infra-code.js';

export function InfraOutroSections() {
  return (
    <>
      <h2>
        <T en="All three in a route" pt="Os três numa rota" />
      </h2>
      <CodeBlock code={together} label="users.ts" />

      <h2>
        <T en="Limitations" pt="Limitações" />
      </h2>
      <aside
        class="callout"
        aria-label="Known limitations"
        data-aria-en="Known limitations"
        data-aria-pt="Limitações conhecidas"
      >
        <Points
          en={
            <>
              <li>
                The memory storage lives in one process (or one Worker isolate) and keeps values by reference, without
                cloning.
              </li>
              <li>
                Expired entries are dropped when accessed, not by a timer; keys that are never read again stay in memory
                until <code>clear()</code>.
              </li>
              <li>
                Tracing does not manage context by itself: pass a parent with{' '}
                <code>span(name, fn, {'{ context }'})</code> or read the incoming header with{' '}
                <code>parseTraceparent</code>; for parent/child spans across async calls, use the OpenTelemetry context
                API.
              </li>
              <li>
                This <code>createLogger</code> is an application logger; the request-logging middleware is{' '}
                <code>logger()</code> from <code>@tupik/middleware</code>.
              </li>
            </>
          }
          pt={
            <>
              <li>
                O storage em memória vive em um processo (ou um isolate de Worker) e guarda valores por referência, sem
                clonar.
              </li>
              <li>
                Entradas expiradas são removidas quando são acessadas, não por timer; chaves que nunca mais são lidas ficam na
                memória até o <code>clear()</code>.
              </li>
              <li>
                O tracing não gerencia contexto sozinho: passe o pai com{' '}
                <code>span(nome, fn, {'{ context }'})</code> ou leia o header recebido com <code>parseTraceparent</code>;
                para spans pai/filho entre chamadas assíncronas, use a API de contexto do OpenTelemetry.
              </li>
              <li>
                Este <code>createLogger</code> é um logger de aplicação; o middleware de log de requisições é o{' '}
                <code>logger()</code> do <code>@tupik/middleware</code>.
              </li>
            </>
          }
        />
      </aside>
    </>
  );
}
