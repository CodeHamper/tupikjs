import { l } from '../i18n';
import type { PackageLanding } from './types';
import { REPO_URL } from '../site';

const usage = `const { app, service } = createUpdatesServer({
  publicUrl: 'https://updates.acme.com',
  apps: [{ id: 'acme', verifier: createVerifier(PUBLIC_KEY) }],
  releases: createPgReleaseStore(pool), // «or D1|ou D1»
  assets: createS3AssetStore(storage), // «or R2|ou R2»
  auth: createGitHubOidcAuth({
    audience: 'https://updates.acme.com',
    trust: [{ appId: 'acme', repository: 'acme/app', ref: 'refs/heads/main', scopes: ['publish'] }],
  }),
});

serve(app, { bodyLimit: 50 * 1024 * 1024 });`;

export const mobileUpdates: PackageLanding = {
  slug: 'mobile-updates',
  name: '@tupik/mobile-updates',
  icon: 'cloud-upload',
  tagline: l('Over-the-air updates for React Native, on your own server.', 'Atualizações pelo ar para React Native, no seu próprio servidor.'),
  title: l('Over-the-air updates, ', 'Atualizações pelo ar, '),
  accent: l('on your own server.', 'no seu próprio servidor.'),
  lead: l(
    'Publish the JavaScript and the images of your app from your own GitHub Actions, to part of the devices or to all of them, and take a bad release back in one request. You keep the server, the files and the signing key.',
    'Publique o JavaScript e as imagens do seu app pelo seu próprio GitHub Actions, para parte dos aparelhos ou para todos, e desfaça uma versão ruim com uma requisição. O servidor, os arquivos e a chave de assinatura ficam com você.',
  ),
  description: l(
    'Self-hosted over-the-air update server for React Native and Expo: signed manifests, gradual rollout, rollback, adoption by release, and a CLI that publishes from GitHub Actions.',
    'Servidor próprio de atualizações pelo ar para React Native e Expo: manifest assinado, rollout gradual, rollback, adoção por versão e uma CLI que publica pelo GitHub Actions.',
  ),
  install: 'npm install @tupik/mobile-updates',
  docs: { label: l('Read the guide', 'Ler o guia'), href: '/docs/mobile-updates/' },
  links: [
    { label: l('API reference', 'Referência da API'), href: '/docs/api/#mobile-updates' },
    { label: l('README', 'README'), href: `${REPO_URL}/tree/main/packages/mobile-updates#readme` },
  ],
  facts: [
    { value: l('1', '1'), label: l('request to roll back, with no upload', 'requisição para o rollback, sem upload') },
    { value: l('0', '0'), label: l('signing keys needed on the server', 'chaves de assinatura exigidas no servidor') },
    { value: l('4', '4'), label: l('backends: PostgreSQL, D1, S3 and R2', 'backends: PostgreSQL, D1, S3 e R2') },
    { value: l('3', '3'), label: l('tables, created by your migration', 'tabelas, criadas pela sua migration') },
  ],
  benefits: {
    heading: {
      eyebrow: l('What it does', 'O que ele faz'),
      title: l('From your CI to the phone', 'Do seu CI até o celular'),
    },
    items: [
      {
        id: 'signed',
        icon: 'shield-check',
        wide: true,
        title: l('Nothing runs unless you signed it', 'Nada roda sem a sua assinatura'),
        text: l(
          'The manifest carries an Ed25519 signature and the SHA-256 of the bundle and of every asset. The server checks them when you publish, and the app checks them again with the public key inside it.',
          'O manifest leva uma assinatura Ed25519 e o SHA-256 do bundle e de cada asset. O servidor confere na publicação, e o app confere de novo com a chave pública que tem dentro dele.',
        ),
      },
      {
        id: 'rollback',
        icon: 'undo',
        title: l('Rollback without a build', 'Rollback sem build'),
        text: l('The files of earlier releases stay in your storage. Going back only changes where the channel points.', 'Os arquivos das versões anteriores ficam no seu armazenamento. Voltar só muda para onde o canal aponta.'),
      },
      {
        id: 'rollout',
        icon: 'gauge',
        title: l('Rollout that does not flicker', 'Rollout que não oscila'),
        text: l('A hash decides which devices are in. Going from 10% to 50% keeps the first ones and adds others.', 'Um hash decide quais aparelhos entram. Ir de 10% para 50% mantém os primeiros e acrescenta outros.'),
      },
      {
        id: 'ci',
        icon: 'key-round',
        title: l('Your CI, without a stored token', 'O seu CI, sem token guardado'),
        text: l('The server knows a GitHub Actions run by its identity, for one app and only from the branch you trust.', 'O servidor reconhece uma execução do GitHub Actions pela identidade dela, para um app e só do branch em que você confia.'),
      },
      {
        id: 'adoption',
        icon: 'activity',
        title: l('Adoption without personal data', 'Adoção sem dado pessoal'),
        text: l('How many installations run each release, by channel. A hash of a random id is all the server keeps.', 'Quantas instalações rodam cada versão, por canal. O servidor só guarda o hash de um id aleatório.'),
      },
      {
        id: 'retry',
        icon: 'check',
        title: l('Safe to run again', 'Pode rodar de novo'),
        text: l('A repeated publication sends only what is missing. A release becomes current when every file is there, never before.', 'Uma publicação repetida envia só o que falta. Uma versão passa a valer quando todos os arquivos estão lá, nunca antes.'),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('A Tupik app, on the runtime you use', 'Um app Tupik, no runtime que você usa'),
    },
    points: [
      l('The same code runs on Node.js, Bun and Cloudflare Workers.', 'O mesmo código roda no Node.js, no Bun e no Cloudflare Workers.'),
      l('Self-hosted is the default and free. CodeHamper can run the same package for you, as an optional paid deployment.', 'Hospedar você mesmo é o padrão, e é grátis. A CodeHamper pode rodar o mesmo pacote para você, como um deploy opcional e pago.'),
      l('It does not build the app or send it to a store, and the native installer is yours.', 'Ele não compila o app nem envia para loja, e o instalador nativo é seu.'),
    ],
    code: usage,
    label: 'server.ts',
  },
  cta: {
    title: l('Publish your first update', 'Publique a sua primeira atualização'),
    lead: l('The guide has the server, the workflow and the code of the app.', 'O guia tem o servidor, o workflow e o código do app.'),
  },
};
