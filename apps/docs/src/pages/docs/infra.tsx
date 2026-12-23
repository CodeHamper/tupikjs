import { l } from '@site-data/i18n';
import { CodeBlock } from '../../components/shell/CodeBlock.js';
import { T } from '../../components/shell/T.js';
import { P, Points } from '../../components/framework-docs/prose.js';
import { defineFrameworkDocPage } from '../../components/framework-docs/page.js';
import { LoggerTable, StorageTable, TracingTable } from '../../components/framework-docs/infra-tables.js';
import { customStorage, install, loggerCode, storageCode, tracingCode, ttlCode } from '../../components/framework-docs/infra-code.js';
import { InfraOutroSections } from '../../components/framework-docs/infra-outro.js';

export default defineFrameworkDocPage({
  slug: 'infra',
  lead: l(
    'Production building blocks with zero dependencies and no node:* imports: pluggable storage, a structured JSON logger and OpenTelemetry-compatible tracing.',
    'Blocos de produção sem dependências e sem imports node:*: storage plugável, logger JSON estruturado e tracing compatível com OpenTelemetry.',
  ),
  children: (
    <>
      <h2>
        <T en="Install" pt="Instalar" />
      </h2>
      <P
        en={
          <>
            <code>@tupik/infra</code> runs on Node.js, Bun, Deno and Cloudflare Workers. The three modules are
            independent: use one without the others.
          </>
        }
        pt={
          <>
            <code>@tupik/infra</code> roda em Node.js, Bun, Deno e Cloudflare Workers. Os três módulos são
            independentes: use um sem os outros.
          </>
        }
      />
      <CodeBlock code={install} label="terminal" />

      <h2>Storage</h2>
      <P
        en={
          <>
            <code>createMemoryStorage(options?: MemoryStorageOptions): Storage</code> is an in-memory key/value store
            with per-entry TTL. Expired entries read as <code>undefined</code> and are dropped on access.{' '}
            <code>namespaced(storage, prefix)</code> stores keys as <code>prefix + ':' + key</code>, and its{' '}
            <code>clear()</code> only clears that namespace.
          </>
        }
        pt={
          <>
            <code>createMemoryStorage(options?: MemoryStorageOptions): Storage</code> é um armazenamento chave/valor em
            memória com TTL por entrada. Entradas expiradas são lidas como <code>undefined</code> e removidas quando são acessadas.{' '}
            <code>namespaced(storage, prefix)</code> grava as chaves como <code>prefix + ':' + key</code>, e o{' '}
            <code>clear()</code> dele limpa só aquele namespace.
          </>
        }
      />
      <CodeBlock code={storageCode} label="storage.ts" />
      <P
        en={<>The clock is injectable, so TTL is testable without timers:</>}
        pt={<>O relógio é injetável, então o TTL é testável sem timers:</>}
      />
      <CodeBlock code={ttlCode} label="ttl.test.ts" />
      <StorageTable />
      <P
        en={
          <>
            To use another backend, implement <code>Storage</code>. The optional <code>keys(prefix?)</code> method is what
            lets <code>namespaced(...).clear()</code> find the namespace's keys; without it, that <code>clear()</code>{' '}
            rejects with a <code>TypeError</code> instead of clearing nothing or everything.
          </>
        }
        pt={
          <>
            Para usar outro backend, implemente <code>Storage</code>. O método opcional <code>keys(prefix?)</code> é o
            que permite a <code>namespaced(...).clear()</code> achar as chaves do namespace; sem ele, esse{' '}
            <code>clear()</code> rejeita com <code>TypeError</code> em vez de não limpar nada ou limpar tudo.
          </>
        }
      />
      <CodeBlock code={customStorage} label="kv-storage.ts" />

      <h2>Logger</h2>
      <P
        en={
          <>
            <code>createLogger(options?: LoggerOptions): Logger</code> writes one JSON object per call to the sink
            (default <code>console.log</code>). Records below <code>level</code> (default <code>info</code>) are skipped.
            Fields are merged in order: <code>base</code>, then <code>child</code> bindings, then per-call fields, and
            the per-call fields win. <code>level</code>, <code>time</code> and <code>msg</code> cannot be overridden.
          </>
        }
        pt={
          <>
            <code>createLogger(options?: LoggerOptions): Logger</code> escreve um objeto JSON por chamada no sink (padrão{' '}
            <code>console.log</code>). Registros abaixo de <code>level</code> (padrão <code>info</code>) são ignorados. Os
            campos são mesclados nesta ordem: <code>base</code>, depois os bindings de <code>child</code>, depois os
            campos da chamada, e os campos da chamada têm prioridade. <code>level</code>, <code>time</code> e <code>msg</code>{' '}
            não podem ser sobrescritos.
          </>
        }
      />
      <CodeBlock code={loggerCode} label="logger.ts" />
      <P
        en={
          <>
            <code>DEFAULT_REDACT_KEYS</code> (<code>authorization</code>, <code>cookie</code>, <code>set-cookie</code>,{' '}
            <code>x-csrf-token</code>, <code>x-api-key</code>, <code>x-auth-token</code>,{' '}
            <code>proxy-authorization</code>, <code>password</code>, <code>senha</code>, <code>token</code>,{' '}
            <code>secret</code>, <code>cpf</code>) plus your <code>redact</code> keys (case-insensitive) become{' '}
            <code>'[redacted]'</code> at any depth up to 8 levels; deeper values become <code>'[truncated]'</code> and
            cycles <code>'[circular]'</code>. IP fields (<code>ip</code>, <code>cf-connecting-ip</code>,{' '}
            <code>x-forwarded-for</code>, <code>x-real-ip</code>) are masked unless <code>maskIp: false</code>.{' '}
            <code>Error</code> values keep <code>name</code> and <code>message</code> (
            <code>errorDetail: 'name'</code> drops the message; <code>'stack'</code> adds the stack, for non-production
            only). The logger never throws: a failing sink or clock is ignored, and fields that cannot be serialized
            become <code>logError: 'unserializable fields'</code>.
          </>
        }
        pt={
          <>
            <code>DEFAULT_REDACT_KEYS</code> (<code>authorization</code>, <code>cookie</code>, <code>set-cookie</code>,{' '}
            <code>x-csrf-token</code>, <code>x-api-key</code>, <code>x-auth-token</code>,{' '}
            <code>proxy-authorization</code>, <code>password</code>, <code>senha</code>, <code>token</code>,{' '}
            <code>secret</code>, <code>cpf</code>) mais as chaves de <code>redact</code> (sem diferenciar maiúsculas)
            viram <code>'[redacted]'</code> em qualquer profundidade até 8 níveis; o que passar disso vira{' '}
            <code>'[truncated]'</code> e ciclos viram <code>'[circular]'</code>. Campos de IP (<code>ip</code>,{' '}
            <code>cf-connecting-ip</code>, <code>x-forwarded-for</code>, <code>x-real-ip</code>) são mascarados, salvo{' '}
            <code>maskIp: false</code>. Valores <code>Error</code> mantêm <code>name</code> e <code>message</code> (
            <code>errorDetail: 'name'</code> tira a mensagem; <code>'stack'</code> inclui a stack, só fora de produção). O
            logger nunca lança: falha do sink ou do relógio é ignorada, e campos que não podem ser serializados viram{' '}
            <code>logError: 'unserializable fields'</code>.
          </>
        }
      />
      <LoggerTable />

      <h2>Tracing</h2>
      <P
        en={
          <>
            <code>createRuntimeTracer(options?: TracingOptions): RuntimeTracer</code> accepts any tracer shaped like
            OpenTelemetry's (<code>TracerLike</code>), so <code>@tupik/infra</code> does not depend on the SDK. Without a
            tracer, <code>enabled</code> is <code>false</code> and <code>span()</code> still runs the function with a
            no-op span. With one, the span ends on success and on error; on error it records the exception, sets the
            error status (code 2) and rethrows the same error. With <code>errorDetail: 'name'</code>, only{' '}
            <code>error.type</code> reaches the trace, never the message. For one span per request that respects the
            route's data classes, use the{' '}
            <a href="/docs/middleware/tracing/">
              <code>tracing</code>
            </a>{' '}
            middleware.
          </>
        }
        pt={
          <>
            <code>createRuntimeTracer(options?: TracingOptions): RuntimeTracer</code> aceita qualquer tracer no formato
            do OpenTelemetry (<code>TracerLike</code>), então o <code>@tupik/infra</code> não depende do SDK. Sem tracer,{' '}
            <code>enabled</code> é <code>false</code> e <code>span()</code> ainda roda a função com um span no-op. Com
            tracer, o span termina no sucesso e no erro; no erro ele registra a exceção, marca o status de erro (código
            2) e relança o mesmo erro. Com <code>errorDetail: 'name'</code>, só o <code>error.type</code> vai para o
            trace, nunca a mensagem. Para um span por requisição que respeita as classes de dados da rota, use o middleware{' '}
            <a href="/docs/middleware/tracing/">
              <code>tracing</code>
            </a>
            .
          </>
        }
      />
      <CodeBlock code={tracingCode} label="tracing.ts" />
      <TracingTable />

      <InfraOutroSections />
    </>
  ),
});
