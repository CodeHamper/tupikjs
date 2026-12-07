import { apiPackages } from '@site-data/api-reference';
import { l } from '@site-data/i18n';
import { VERSION } from '@site-data/site';
import { CodeBlock } from '../../components/shell/CodeBlock.js';
import { T } from '../../components/shell/T.js';
import { P } from '../../components/framework-docs/prose.js';
import { defineFrameworkDocPage } from '../../components/framework-docs/page.js';
import { ApiIndex, ApiPackages } from '../../components/framework-docs/api-sections.js';

const together = `import { createApp, createModule } from '@tupik/core';
import { helmet } from '@tupik/middleware';
import { createTestApp } from '@tupik/testing';

const app = createApp().register(
  createModule().use(helmet()).get('/', { access: 'public', handler: () => ({ ok: true }) }),
);

const t = createTestApp(app);
const res = await t.get<{ ok: boolean }>('/');
// «in-process, no socket: 200, { ok: true }, x-frame-options: DENY|in-process, sem socket: 200, { ok: true }, x-frame-options: DENY»
await t.close();`;

export default defineFrameworkDocPage({
  slug: 'api',
  lead: l(
    `Public exports of the ${apiPackages.length} packages, taken from each package src/index.ts. Signatures are shortened; the source code is the reference.`,
    `Exports públicos dos ${apiPackages.length} pacotes, tirados do src/index.ts de cada pacote. Assinaturas resumidas; o código-fonte é a referência.`,
  ),
  children: (
    <>
      <h2>
        <T en="Packages" pt="Pacotes" />
      </h2>
      <ApiIndex />
      <P
        en={
          <>
            Version <code>{VERSION}</code>, published on npm; every package shares it. <code>create-tupik</code> is a CLI
            (<code>pnpm create tupik</code>), listed with its command. Other command lines: <code>tupik</code> and{' '}
            <code>tupik-contract</code> (<code>@tupik/openapi</code>, helpers in <code>@tupik/openapi/cli</code>),{' '}
            <code>tupik-fuzz</code> (<code>@tupik/testing</code>, <code>@tupik/testing/cli</code>) and{' '}
            <code>tupik-lint</code> (<code>@tupik/lint</code>). On Cloudflare Workers, import{' '}
            <code>@tupik/password/workers</code>.
          </>
        }
        pt={
          <>
            Versão <code>{VERSION}</code>, publicada no npm; todos os pacotes a compartilham. <code>create-tupik</code> é
            uma CLI (<code>pnpm create tupik</code>), listada com o seu comando. Outras linhas de comando:{' '}
            <code>tupik</code> e <code>tupik-contract</code> (<code>@tupik/openapi</code>, helpers em{' '}
            <code>@tupik/openapi/cli</code>), <code>tupik-fuzz</code> (<code>@tupik/testing</code>,{' '}
            <code>@tupik/testing/cli</code>) e <code>tupik-lint</code> (<code>@tupik/lint</code>). No Cloudflare
            Workers, importe <code>@tupik/password/workers</code>.
          </>
        }
      />
      <CodeBlock code={together} label="packages-together.ts" />

      <ApiPackages />
    </>
  ),
});
