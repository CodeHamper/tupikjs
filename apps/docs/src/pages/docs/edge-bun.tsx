import { l } from '@site-data/i18n';
import { CodeBlock } from '../../components/shell/CodeBlock.js';
import { P } from '../../components/framework-docs/prose.js';
import { defineFrameworkDocPage } from '../../components/framework-docs/page.js';
import { CloudflareSections } from '../../components/framework-docs/edge-bun-cloudflare.js';
import { bun } from '../../components/framework-docs/edge-bun-code.js';
import { DenoFastlySections } from '../../components/framework-docs/edge-bun-deno-fastly.js';

export default defineFrameworkDocPage({
  slug: 'edge-bun',
  lead: l(
    'The same app runs on Cloudflare Workers, Deno, Fastly Compute and Bun, all verified: the adapters only forward the incoming Request.',
    'O mesmo app roda em Cloudflare Workers, Deno, Fastly Compute e Bun, todos verificados: os adaptadores só encaminham a Request recebida.',
  ),
  children: (
    <>
      <CloudflareSections />

      <DenoFastlySections />

      <h2>Bun</h2>
      <P
        en={
          <>
            <code>createBunHandler(app)</code> returns a <code>fetch</code> compatible with <code>Bun.serve</code>;{' '}
            <code>serveBun(app, options)</code> starts the server and throws outside Bun. It registers the app paths as
            native <code>Bun.serve({'{ routes }'})</code> and keeps <code>fetch</code> as fallback; hooks, access rules
            and middleware run the same way.
          </>
        }
        pt={
          <>
            <code>createBunHandler(app)</code> devolve um <code>fetch</code> compatível com <code>Bun.serve</code>;{' '}
            <code>serveBun(app, options)</code> sobe o servidor e lança erro fora do Bun. Ele registra os caminhos do
            app como <code>Bun.serve({'{ routes }'})</code> nativo e mantém o <code>fetch</code> como reserva; hooks,
            regras de acesso e middleware funcionam igual.
          </>
        }
      />
      <CodeBlock code={bun} label="bun.ts" />
    </>
  ),
});
