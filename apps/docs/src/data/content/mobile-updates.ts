import { l } from '../i18n';
import { code, list, note, orderedList, p, section, table, type ContentGuide } from '../guide-blocks';

const serverCode = `import pg from 'pg';
import { serve } from '@tupik/node';
import { createGitHubOidcAuth, createPgReleaseStore, createS3AssetStore, createUpdatesServer, createVerifier } from '@tupik/mobile-updates';

const publicUrl = 'https://updates.acme.com'; // «as the phones see it; it is signed|como os celulares veem; faz parte da assinatura»

const { app, service } = createUpdatesServer({
  publicUrl,
  apps: [{ id: 'acme', verifier: createVerifier(UPDATES_PUBLIC_KEY) }],
  releases: createPgReleaseStore(new pg.Pool({ connectionString: DATABASE_URL })),
  assets: createS3AssetStore({ endpoint: 'https://s3.us-east-1.amazonaws.com', region: 'us-east-1', bucket: 'acme-updates', credentials }),
  auth: createGitHubOidcAuth({
    audience: publicUrl,
    trust: [{ appId: 'acme', repository: 'acme/app', ref: 'refs/heads/main', scopes: ['publish', 'rollout', 'rollback', 'read'] }],
  }),
});

serve(app, { port: 3000, bodyLimit: 50 * 1024 * 1024 }); // «the default, 1 MiB, is smaller than a bundle|o padrão, 1 MiB, é menor que um bundle»`;

const workerCode = `import { env } from 'cloudflare:workers';
import { createEdgeWorker } from '@tupik/edge';
import { createD1ReleaseStore, createR2AssetStore, createUpdatesServer } from '@tupik/mobile-updates';

const { app } = createUpdatesServer({
  releases: createD1ReleaseStore(env.DB),
  assets: createR2AssetStore(env.FILES),
  // «publicUrl, apps and auth as above|publicUrl, apps e auth como acima»
});

export default createEdgeWorker(app);`;

const workflowCode = `name: updates

on:
  push:
    branches: [main]

permissions:
  contents: read

concurrency:
  group: updates-\${{ github.ref }}
  cancel-in-progress: false

jobs:
  publish:
    runs-on: ubuntu-latest
    timeout-minutes: 20
    permissions:
      contents: read
      id-token: write # «the identity of the run, for --oidc|a identidade da execução, para o --oidc»
    strategy:
      matrix:
        platform: [android, ios]
    env:
      # «the same values as the build in the store|os mesmos valores do build que está na loja»
      APP_VARIANT: production
      EXPO_PUBLIC_API_URL: \${{ vars.EXPO_PUBLIC_API_URL }}
      EXPO_PUBLIC_UPDATES_URL: \${{ vars.TUPIK_UPDATES_URL }}/v1/apps/acme/manifest
      EXPO_PUBLIC_UPDATES_CHANNEL: production
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          persist-credentials: false
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: 22
          cache: npm
      - run: npm ci
      - run: npx expo export --platform \${{ matrix.platform }} --output-dir dist
      - run: >-
          npx tupik-updates publish --oidc --app acme --channel production
          --platform \${{ matrix.platform }} --runtime-version 1 --export dist --rollout 10
        env:
          TUPIK_UPDATES_URL: \${{ vars.TUPIK_UPDATES_URL }}
          TUPIK_UPDATES_PRIVATE_KEY: \${{ secrets.TUPIK_UPDATES_PRIVATE_KEY }}`;

const appCode = `import { createUpdates, createUpdateTransport } from '@tupik/mobile';

const updates = createUpdates({
  endpoint: 'https://updates.acme.com/v1/apps/acme/manifest',
  channel: 'production',
  platform: 'android',
  runtimeVersion: '1',
  current, // «id and createdAt of the running manifest|id e createdAt do manifest que está rodando»
  transport: createUpdateTransport({ installationId }), // «random, kept on the device|aleatório, guardado no aparelho»
  verifier, // «Ed25519 and SHA-256, with your public key|Ed25519 e SHA-256, com a sua chave pública»
  installer, // «the native side, which you write|o lado nativo, escrito por você»
});

const result = await updates.checkForUpdate();
if (result.status === 'available') await updates.applyUpdate(result.manifest);`;

const commandsCode = `tupik-updates status   --app acme --channel production --platform android --runtime-version 1
tupik-updates rollout  --percentage 50 --app acme --channel production --platform android --runtime-version 1
tupik-updates rollback --app acme --channel production --platform android --runtime-version 1
tupik-updates adoption --app acme --channel production --days 7`;

/** /docs/mobile-updates/: servidor OTA próprio e publicação pelo GitHub Actions do cliente. */
const mobileUpdates: ContentGuide = {
  slug: 'mobile-updates',
  lead: l(
    'Run your own over-the-air update server, publish from your own GitHub Actions, and take a bad release back in one request.',
    'Rode o seu próprio servidor de atualizações, publique pelo seu próprio GitHub Actions e desfaça uma versão ruim com uma requisição.',
  ),
  sections: [
    section(
      l('How it works', 'Como funciona'),
      orderedList(
        l('Your workflow exports the bundle and sends the files to your server.', 'O seu workflow exporta o bundle e envia os arquivos para o seu servidor.'),
        l('It signs the manifest with a key that only your repository has. The server checks the signature and the SHA-256 of each file before anything becomes current.', 'Ele assina o manifest com uma chave que só o seu repositório tem. O servidor confere a assinatura e o SHA-256 de cada arquivo antes de qualquer coisa valer.'),
        l('The app asks for the manifest, checks the same things with the public key inside it, and installs.', 'O app pede o manifest, confere as mesmas coisas com a chave pública que tem dentro dele e instala.'),
      ),
      p(
        'Running <code>@tupik/mobile-updates</code> on your own infrastructure is the default, and it is free. CodeHamper can also run the same package for you, as an optional paid deployment. The API and your key stay the same: what changes in the app is the address of the manifest.',
        'Rodar o <code>@tupik/mobile-updates</code> na sua infraestrutura é o padrão, e é grátis. A CodeHamper também pode rodar o mesmo pacote para você, como um deploy opcional e pago. A API e a sua chave continuam as mesmas: o que muda no app é o endereço do manifest.',
      ),
      note(
        'The package does not build the app, send it to a store or keep store credentials. It has no native installer either: replacing the bundle on the phone needs native code of yours.',
        'O pacote não compila o app, não envia para loja e não guarda credenciais de loja. Também não tem instalador nativo: trocar o bundle no celular exige código nativo seu.',
      ),
    ),
    section(
      l('Create the keys and the tables', 'Criar as chaves e as tabelas'),
      code('npx --package @tupik/mobile-updates tupik-updates keygen\nnpx --package @tupik/mobile-updates tupik-updates schema  # «SQL for PostgreSQL and D1|SQL para PostgreSQL e D1»', 'terminal'),
      p(
        'The public key goes in the server and in the app. The private one goes in the secret <code>TUPIK_UPDATES_PRIVATE_KEY</code> of the repository of the app. Keep a copy in a safe place: an installed app accepts only updates signed with it. Give each app its own pair: the phone does not check which app a manifest was made for.',
        'A chave pública vai no servidor e no app. A privada vai no segredo <code>TUPIK_UPDATES_PRIVATE_KEY</code> do repositório do app. Guarde uma cópia em lugar seguro: um app instalado só aceita atualizações assinadas com ela. Dê a cada app o seu próprio par: o celular não confere para qual app um manifest foi feito.',
      ),
    ),
    section(
      l('Run the server', 'Rodar o servidor'),
      p('On Node.js, with PostgreSQL and any storage with the S3 API:', 'No Node.js, com PostgreSQL e qualquer armazenamento com a API do S3:'),
      code(serverCode, 'server.ts'),
      p('On Cloudflare Workers, with D1 and R2, there is no credential to keep:', 'No Cloudflare Workers, com D1 e R2, não há credencial para guardar:'),
      code(workerCode, 'worker.ts'),
      list(
        l('The routes that phones call have no credential. Put a limit on them, as with <code>rateLimit</code> of <a href="/docs/middleware/">@tupik/middleware</a>.', 'As rotas que os celulares chamam não têm credencial. Coloque um limite nelas, como com o <code>rateLimit</code> do <a href="/docs/middleware/">@tupik/middleware</a>.'),
        l('With a CDN or a public bucket in front of the files, pass its address in <code>filesUrl</code>.', 'Com uma CDN ou um bucket público na frente dos arquivos, passe o endereço em <code>filesUrl</code>.'),
        l('Call <code>service.prune(\'acme\')</code> on a schedule. It deletes old files and never the ones in use. Do not set an expiration rule on the bucket.', 'Chame <code>service.prune(\'acme\')</code> de tempos em tempos. Ele apaga arquivos antigos e nunca os que estão em uso. Não configure regra de expiração no bucket.'),
      ),
    ),
    section(
      l('Publish from your GitHub Actions', 'Publicar pelo seu GitHub Actions'),
      p(
        'Install the package in the app with <code>npm install --save-dev @tupik/mobile-updates</code>, create the variable <code>TUPIK_UPDATES_URL</code> and the secret with the key, and add the workflow:',
        'Instale o pacote no app com <code>npm install --save-dev @tupik/mobile-updates</code>, crie a variável <code>TUPIK_UPDATES_URL</code> e o segredo com a chave, e adicione o workflow:',
      ),
      code(workflowCode, '.github/workflows/updates.yml'),
      p(
        'With <code>--oidc</code> the repository stores no token: the server recognizes the identity of the run, and only from the branch or the environment you listed. For another CI, <code>tupik-updates token</code> creates a token, <code>createTokenAuth</code> takes its SHA-256, and the secret <code>TUPIK_UPDATES_TOKEN</code> replaces <code>--oidc</code>. Either way a rule or a token is for one app, with only the scopes and channels you give it. A repository with two apps has a rule for each: the run gets every rule that matches it.',
        'Com <code>--oidc</code> o repositório não guarda token: o servidor reconhece a identidade da execução, e só do branch ou do environment que você listou. Em outro CI, <code>tupik-updates token</code> cria um token, o <code>createTokenAuth</code> recebe o SHA-256 dele, e o segredo <code>TUPIK_UPDATES_TOKEN</code> substitui o <code>--oidc</code>. Nos dois casos a regra ou o token vale para um app, só com os escopos e canais que você der. Um repositório com dois apps tem uma regra para cada um: a execução recebe todas as regras que casam com ela.',
      ),
      p(
        'Running a failed job again finishes the same publication: files that already arrived are not sent twice, and a release becomes current only when all of them are there. Do it only while no newer release came out: an old job would publish its old code over it.',
        'Rodar de novo um job que falhou termina a mesma publicação: arquivos que já chegaram não são enviados outra vez, e uma versão só passa a valer quando todos estão lá. Só faça isso enquanto não saiu versão mais nova: um job antigo publicaria o código antigo por cima dela.',
      ),
    ),
    section(
      l('Connect the app', 'Conectar o app'),
      code(appCode, 'updates.ts'),
      p(
        'The <a href="https://github.com/CodeHamper/tupikjs/tree/main/packages/mobile-updates#4-app">README</a> has an example of the verifier. <code>transport.report()</code> is optional and feeds the adoption numbers. The server stores a hash of the installation id, the release and the day, and nothing about the person or the phone.',
        'O <a href="https://github.com/CodeHamper/tupikjs/tree/main/packages/mobile-updates#4-app">README</a> tem um exemplo do verifier. O <code>transport.report()</code> é opcional e alimenta os números de adoção. O servidor guarda um hash do id da instalação, a versão e o dia, e nada sobre a pessoa ou o aparelho.',
      ),
    ),
    section(
      l('Rollout, rollback and adoption', 'Rollout, rollback e adoção'),
      code(commandsCode, 'terminal'),
      table(
        l('Operations of the update server', 'Operações do servidor de atualizações'),
        [l('Operation', 'Operação'), l('What happens', 'O que acontece')],
        [
          ['<code>rollout</code>', l('The place of a device comes from a hash of the release and the installation id. Raising the percentage only adds devices; the others stay on the last complete release.', 'O lugar de um aparelho vem de um hash da versão e do id da instalação. Aumentar a porcentagem só acrescenta aparelhos; os outros ficam na última versão completa.')],
          ['<code>rollout --percentage 0</code>', l('No new device gets the update. The ones that have it keep it.', 'Nenhum aparelho novo recebe a atualização. Quem já tem continua com ela.')],
          ['<code>rollback</code>', l('The channel points at the earlier release, for every device. Its files never left the storage, so nothing is built or uploaded.', 'O canal aponta para a versão anterior, para todos os aparelhos. Os arquivos dela nunca saíram do armazenamento, então nada é compilado nem enviado.')],
          ['<code>adoption</code>', l('Installations by release, in the last days.', 'Instalações por versão, nos últimos dias.')],
        ],
      ),
      p(
        'A rollback is a new signed manifest with a new date, because the app refuses anything older than what it runs. It takes the signing key, so run it from a workflow too: the <a href="https://github.com/CodeHamper/tupikjs/tree/main/packages/mobile-updates#3-publish-from-your-github-actions">README</a> has one. With <code>--from</code> and the id of the update to take out, running the command again never goes back twice. Before it signs, the CLI checks that the release is the one you signed when you published it, so a server that was broken into cannot get other code signed. To need only a token, give the app a <code>signer</code> on the server: then whoever breaks into the server can sign updates as well.',
        'Um rollback é um novo manifest assinado, com data nova, porque o app recusa qualquer coisa mais antiga do que a que está rodando. Ele usa a chave de assinatura, então rode também por um workflow: o <a href="https://github.com/CodeHamper/tupikjs/tree/main/packages/mobile-updates#3-publish-from-your-github-actions">README</a> tem um. Com <code>--from</code> e o id da atualização a retirar, repetir o comando nunca volta duas vezes. Antes de assinar, a CLI confere se a versão é a que você assinou na publicação, então um servidor invadido não consegue a assinatura de outro código. Para precisar só de um token, dê ao app um <code>signer</code> no servidor: nesse caso, quem invadir o servidor também consegue assinar atualizações.',
      ),
      p(
        'Each command takes only its own options. With one of another command, such as <code>publish --percentage</code>, it ends with the code 2 and changes nothing: the percentage a release starts with is <code>publish --rollout</code>. <code>rollout --release &lt;id&gt;</code> changes the percentage only while that release is the current one.',
        'Cada comando aceita só as próprias opções. Com uma de outro comando, como <code>publish --percentage</code>, ele termina com o código 2 e não altera nada: a porcentagem inicial de uma versão é <code>publish --rollout</code>. O <code>rollout --release &lt;id&gt;</code> só altera a porcentagem enquanto essa versão é a atual.',
      ),
      note(
        'When a partial release is bad, roll back before you publish the fix. A fix at 10% reaches only the devices inside its own 10%: the others that have the bad release stay on it.',
        'Quando uma versão parcial é ruim, faça o rollback antes de publicar a correção. Uma correção a 10% só chega aos aparelhos dentro dos 10% dela: os outros que têm a versão ruim continuam nela.',
      ),
      note(
        'Devices see a rollback the next time they ask for the manifest, which is never cached. A rollback needs an earlier release: when the first one is bad, set its rollout to 0 and publish a fixed one.',
        'Os aparelhos veem um rollback na próxima vez que pedem o manifest, que nunca fica em cache. Um rollback precisa de uma versão anterior: quando a primeira é ruim, coloque o rollout dela em 0 e publique uma corrigida.',
      ),
    ),
  ],
};

export const mobileUpdatesGuides: readonly ContentGuide[] = [mobileUpdates];
