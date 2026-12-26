import { l } from '../i18n';
import type { PackageLanding } from './types';
import { REPO_URL } from '../site';

const usage = `const session = createSession({
  baseUrl,
  store: createSecureTokenStore(SecureStore),
  refresh, // «one call, however many requests wait for it|uma chamada, com quantas requisições esperarem por ela»
});
const api = createSessionClient<typeof app>(session);

const result = await api.get('/orders/:id', { params: { id } });

// «comes back on its own, from the last event|volta sozinho, do último evento»
const stream = openEventStream(\`\${baseUrl}/events\`, {
  fetch: session.fetch,
  onEvent: (event) => show(event.data),
});
pauseInBackground(AppState, stream);`;

export const mobile: PackageLanding = {
  slug: 'mobile',
  name: '@tupik/mobile',
  icon: 'smartphone',
  tagline: l('Session, live streams and deep links for React Native.', 'Sessão, streams ao vivo e deep links para React Native.'),
  title: l('Your Tupik backend, ', 'O seu backend Tupik, '),
  accent: l('in a mobile app.', 'num app de celular.'),
  lead: l(
    'Phones lose the network, go to the background and open links from strangers. This layer over the typed client keeps the session in secure storage, reconnects the streams and lets through only the links you listed.',
    'Celulares perdem a rede, vão para segundo plano e abrem links de desconhecidos. Esta camada sobre o cliente tipado guarda a sessão no armazenamento seguro, reconecta os streams e só deixa passar os links que você listou.',
  ),
  description: l(
    'Typed session with secure token storage, reconnecting SSE and WebSocket, deep links as an allow-list and an update hook for React Native and Expo apps with a Tupik backend.',
    'Sessão tipada com token em armazenamento seguro, SSE e WebSocket que reconectam, deep links por lista de permissão e um gancho de atualização para apps React Native e Expo com backend Tupik.',
  ),
  install: 'npx expo install @tupik/mobile',
  docs: { label: l('Read the guide', 'Ler o guia'), href: '/docs/mobile/' },
  links: [
    { label: l('API reference', 'Referência da API'), href: '/docs/api/#mobile' },
    { label: l('README', 'README'), href: `${REPO_URL}/tree/main/packages/mobile#readme` },
  ],
  facts: [
    { value: l('0', '0'), label: l('native modules in the package', 'módulos nativos no pacote') },
    { value: l('1', '1'), label: l('refresh at a time, for any number of requests', 'renovação por vez, para qualquer número de requisições') },
    { value: l('30 s', '30 s'), label: l('longest wait between two attempts, by default', 'maior espera entre duas tentativas, por padrão') },
    { value: l('1', '1'), label: l('command for a complete app', 'comando para um app completo') },
  ],
  benefits: {
    heading: {
      eyebrow: l('What it does', 'O que ele faz'),
      title: l('The parts every app writes again', 'As partes que todo app escreve de novo'),
    },
    items: [
      {
        id: 'session',
        icon: 'lock',
        wide: true,
        title: l('A session that survives the real world', 'Uma sessão que aguenta o mundo real'),
        text: l(
          'Tokens live in the Keychain or Keystore and go only to your API. A 401 renews them once and repeats the request; a sign-out in the middle of a refresh stays a sign-out.',
          'Os tokens ficam no Keychain ou no Keystore e só vão para a sua API. Um 401 os renova uma vez e repete a requisição; um logout no meio da renovação continua sendo logout.',
        ),
      },
      {
        id: 'streams',
        icon: 'activity',
        title: l('Streams that come back', 'Streams que voltam'),
        text: l('SSE and WebSocket reconnect with backoff and jitter, pause in the background and leave no timer behind after `close()`.', 'SSE e WebSocket reconectam com espera crescente e aleatória, pausam em segundo plano e não deixam timer depois do `close()`.'),
      },
      {
        id: 'links',
        icon: 'link',
        title: l('Links by allow-list', 'Links por lista de permissão'),
        text: l('Only the listed routes open, with params typed from the path and checked before your code sees them.', 'Só abrem as rotas da lista, com params tipados pelo caminho e conferidos antes de chegar ao seu código.'),
      },
      {
        id: 'ports',
        icon: 'plug',
        title: l('You bring the platform', 'Você traz a plataforma'),
        text: l('Storage, `Linking` and `AppState` come in as small objects. Swap any of them, or fake it in a test.', 'Armazenamento, `Linking` e `AppState` entram como objetos pequenos. Troque qualquer um, ou simule num teste.'),
      },
      {
        id: 'template',
        icon: 'terminal',
        title: l('A template to start from', 'Um template para começar'),
        text: l('`create-tupik --template mobile` writes an Expo app, an example API and a workflow that builds in your own GitHub Actions.', '`create-tupik --template mobile` escreve um app Expo, uma API de exemplo e um workflow que compila no seu próprio GitHub Actions.'),
      },
      {
        id: 'updates',
        icon: 'download',
        title: l('A hook for updates', 'Um gancho para atualizações'),
        text: l('Off by default. It checks the signature and the SHA-256 of an update, and talks to a server of `@tupik/mobile-updates`.', 'Desligado por padrão. Confere a assinatura e o SHA-256 de uma atualização, e conversa com um servidor do `@tupik/mobile-updates`.'),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('The same typed client, with a session', 'O mesmo cliente tipado, com sessão'),
    },
    points: [
      l('Paths, params and answers come from `typeof app`, as in `@tupik/client`.', 'Caminhos, params e respostas vêm de `typeof app`, como no `@tupik/client`.'),
      l('Every subscription returns the function that ends it, ready for `useEffect`.', 'Toda inscrição devolve a função que a encerra, pronta para o `useEffect`.'),
      l('SSE needs a `fetch` that streams; the global one of Expo does.', 'O SSE precisa de um `fetch` com streaming; o global do Expo tem.'),
    ],
    code: usage,
    label: 'session.ts',
  },
  cta: {
    title: l('Create the app', 'Crie o app'),
    lead: l('`npx create-tupik my-app --template mobile` has all of it in place.', '`npx create-tupik my-app --template mobile` já vem com tudo isso.'),
  },
};
