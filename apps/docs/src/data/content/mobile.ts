import { l } from '../i18n';
import { code, list, note, orderedList, p, section, table, type ContentGuide } from '../guide-blocks';

const sessionCode = `import * as SecureStore from 'expo-secure-store';
import { createTypedClient } from '@tupik/client';
import { createSession, createSessionClient } from '@tupik/mobile';
import { createSecureTokenStore } from '@tupik/mobile/expo';
import type { app } from './api/app'; // «only the type|só o tipo»

const baseUrl = 'https://api.acme.com';
const publicApi = createTypedClient<typeof app>({ baseUrl });

export const session = createSession({
  baseUrl,
  store: createSecureTokenStore(SecureStore),
  refresh: async ({ refreshToken = '' }, signal) => {
    const result = await publicApi.post('/sessions/refresh', { body: { refreshToken }, signal });
    if (result.ok) return result.data; // «without a refreshToken, the current one stays|sem refreshToken, o atual continua»
    if (result.response?.status === 401) return null; // «refused: the session ends|recusado: a sessão acaba»
    throw result.error; // «no answer: try again later|sem resposta: tenta de novo depois»
  },
});

export const api = createSessionClient<typeof app>(session);`;

const statusCode = `const status = useSyncExternalStore(session.subscribe, session.getStatus);
useEffect(() => void session.restore(), []);

if (status === 'loading') return <Loading label="…" />;
return status === 'signed-in' ? <Home /> : <SignIn />;`;

const streamCode = `useEffect(() => {
  const stream = openEventStream(\`\${baseUrl}/events\`, {
    fetch: session.fetch,
    idleTimeoutMs: 60_000, // «above the heartbeat of the server|acima do heartbeat do servidor»
    onEvent: () => reload(),
    onStatus: (status) => setLive(status === 'open'),
  });
  const stopWatching = pauseInBackground(AppState, stream);
  return () => {
    stopWatching();
    stream.close();
  };
}, []);`;

const linkCode = `const links = createDeepLinks({
  prefixes: ['acme://', 'https://app.acme.com'],
  routes: {
    order: { path: '/orders/:id', query: ['tab'] },
    profile: '/profile',
  },
});

// «open a screen|abrir uma tela»
useEffect(() => links.listen(Linking, (link) => navigate(link)), []);

// «or call a typed procedure|ou chamar um procedimento tipado»
await links.dispatch(url, {
  order: ({ params }) => api.get('/orders/:id', { params }),
  profile: () => api.get('/me'),
});`;

const updatesCode = `const updates = createUpdates({
  endpoint: process.env.EXPO_PUBLIC_UPDATES_URL,
  channel: process.env.EXPO_PUBLIC_UPDATES_CHANNEL,
  platform: 'android',
  runtimeVersion: '1',
  current, // «id and date of the running bundle|id e data do bundle que está rodando»
  transport: createUpdateTransport({ installationId }), // «random, kept on the device|aleatório, guardado no aparelho»
  verifier,
  installer,
});

await updates.checkForUpdate(); // «{ status: 'disabled', missing } until every part is given|{ status: 'disabled', missing } até receber todas as partes»`;

/** /docs/mobile/: do template ao build no GitHub Actions do cliente, e as peças do `@tupik/mobile`. */
const mobile: ContentGuide = {
  slug: 'mobile',
  lead: l(
    'Create an Expo app that talks to a Tupik backend, keep its session safe, and build it on your own GitHub Actions.',
    'Crie um app Expo que conversa com um backend Tupik, guarde a sessão com segurança e compile no seu próprio GitHub Actions.',
  ),
  sections: [
    section(
      l('Create the app', 'Criar o app'),
      code('npx create-tupik my-app --template mobile\ncd my-app\nnpm install\nnpm run api      # «the example API|a API de exemplo»\nnpm run android  # «or npm run ios, in another terminal|ou npm run ios, em outro terminal»', 'terminal'),
      p(
        'The template has a sign-in, a list with live events and a screen that opens by link, drawn with <a href="/docs/ui-native/">@tupik/ui-native</a>. The example API is in <code>src/api</code>, and the app imports only its type: change a route and the call that no longer fits stops compiling.',
        'O template tem login, uma lista com eventos ao vivo e uma tela que abre por link, desenhados com o <a href="/docs/ui-native/">@tupik/ui-native</a>. A API de exemplo fica em <code>src/api</code>, e o app importa só o tipo dela: mude uma rota e a chamada que não serve mais deixa de compilar.',
      ),
      p(
        'With an app you already have, install <code>@tupik/mobile</code>. It has no native code and does not import Expo: you pass the platform modules in.',
        'Num app que já existe, instale o <code>@tupik/mobile</code>. Ele não tem código nativo nem importa o Expo: você passa os módulos da plataforma.',
      ),
      code('npx expo install @tupik/mobile @tupik/client expo-secure-store', 'terminal'),
      note(
        'The package is in <code>0.x</code>: a minor release may change its API. Its tests run on Node.js with simulated platform modules, and CI bundles the template for Android and iOS. It was not tried on a physical device yet.',
        'O pacote está na <code>0.x</code>: uma versão minor pode mudar a API. Os testes rodam no Node.js com módulos de plataforma simulados, e o CI empacota o template para Android e iOS. Ele ainda não foi testado num aparelho físico.',
      ),
    ),
    section(
      l('Session', 'Sessão'),
      code(sessionCode, 'session.ts'),
      list(
        l('The tokens stay in the Keychain or Keystore, through a <code>TokenStore</code> with three functions: <code>get</code>, <code>set</code> and <code>delete</code>.', 'Os tokens ficam no Keychain ou no Keystore, por um <code>TokenStore</code> de três funções: <code>get</code>, <code>set</code> e <code>delete</code>.'),
        l('The access token goes only to the origin of <code>baseUrl</code>.', 'O token de acesso só vai para a origem de <code>baseUrl</code>.'),
        l('A 401 renews the token and repeats the request once. Requests that arrive together share one refresh.', 'Um 401 renova o token e repete a requisição uma vez. Requisições que chegam juntas dividem uma só renovação.'),
        l('A refresh without an answer keeps the session: the request fails like one without a network, and the stream tries again. A 401 that reaches you is final.', 'Uma renovação sem resposta mantém a sessão: a requisição falha como se não houvesse rede, e o stream tenta de novo. Um 401 que chega até você é definitivo.'),
        l('A sign-out during a refresh is final: tokens that arrive later are dropped.', 'Um logout durante a renovação é definitivo: tokens que chegam depois são descartados.'),
      ),
      p('The status is ready for <code>useSyncExternalStore</code> and never contains a token:', 'O status é pronto para o <code>useSyncExternalStore</code> e nunca contém um token:'),
      code(statusCode, 'App.tsx'),
      note(
        'On iOS the Keychain outlives an uninstall, so a reinstalled app may find its old session.',
        'No iOS o Keychain sobrevive à desinstalação, então um app reinstalado pode encontrar a sessão antiga.',
      ),
    ),
    section(
      l('Live events and WebSocket', 'Eventos ao vivo e WebSocket'),
      code(streamCode, 'Orders.tsx'),
      p(
        'A dropped connection comes back under an exponential backoff: 1 second, doubled up to 30, with half of each delay random so that many phones do not return together. <code>Last-Event-ID</code> tells the server where to continue. <code>openSocket</code> does the same for a WebSocket, with <code>headers: () =&gt; session.headers()</code> for the token.',
        'Uma conexão que caiu volta com espera exponencial: 1 segundo, dobrando até 30, com metade de cada espera aleatória para que muitos celulares não voltem juntos. O <code>Last-Event-ID</code> diz ao servidor de onde continuar. O <code>openSocket</code> faz o mesmo para um WebSocket, com <code>headers: () =&gt; session.headers()</code> para o token.',
      ),
      table(
        l('States of a stream', 'Estados de um stream'),
        [l('Status', 'Status'), l('Meaning', 'Significado')],
        [
          ['<code>connecting</code>, <code>open</code>', l('An attempt is running, or the connection is up.', 'Há uma tentativa em andamento, ou a conexão está de pé.')],
          ['<code>waiting</code>', l('The next attempt is scheduled. <code>resume()</code> skips the wait.', 'A próxima tentativa está marcada. <code>resume()</code> pula a espera.')],
          ['<code>paused</code>', l('Disconnected by <code>pause()</code>, as in the background.', 'Desconectado por <code>pause()</code>, como em segundo plano.')],
          ['<code>closed</code>', l('Ended by <code>close()</code> or by the signal. No callback runs after it.', 'Encerrado por <code>close()</code> ou pelo signal. Nenhum callback roda depois.')],
          ['<code>failed</code>', l('The server refused in a way a retry cannot fix, such as a 403.', 'O servidor recusou de um jeito que repetir não resolve, como um 403.')],
        ],
      ),
      p(
        'An attempt has 1 minute to connect (<code>connectTimeoutMs</code>). A phone that changes networks may keep a dead connection open for minutes: with <code>idleTimeoutMs</code>, off by default, a connection that stays silent for that long is opened again. Set it above the interval at which the server sends something. A comment counts in SSE; in a WebSocket only a message does.',
        'Uma tentativa tem 1 minuto para conectar (<code>connectTimeoutMs</code>). Um celular que troca de rede pode manter aberta por minutos uma conexão morta: com <code>idleTimeoutMs</code>, desligado por padrão, uma conexão em silêncio por esse tempo é aberta de novo. Use um valor acima do intervalo em que o servidor envia algo. No SSE um comentário conta; no WebSocket, só uma mensagem.',
      ),
      note(
        'SSE needs a <code>fetch</code> that streams the body. The global one of Expo does. The one of React Native without Expo does not, and the stream ends with an error that says so.',
        'O SSE precisa de um <code>fetch</code> que entregue o corpo aos poucos. O global do Expo entrega. O do React Native sem Expo não, e o stream termina com um erro que diz isso.',
      ),
    ),
    section(
      l('Deep links', 'Deep links'),
      p(
        'Any app or web page can open a link of yours, so treat it as input from a stranger. Only the prefixes and routes on the list pass, and the params are typed from the path.',
        'Qualquer app ou página pode abrir um link seu, então trate como entrada de um desconhecido. Só passam os prefixos e as rotas da lista, e os params são tipados pelo caminho.',
      ),
      code(linkCode, 'links.ts'),
      list(
        l('A param has 1 to 128 letters, digits, <code>_</code> and <code>-</code>, unless the route gives its own <code>RegExp</code>. An encoded slash or a <code>..</code> is refused.', 'Um param tem de 1 a 128 letras, dígitos, <code>_</code> e <code>-</code>, a menos que a rota traga a própria <code>RegExp</code>. Uma barra codificada ou um <code>..</code> é recusado.'),
        l('Query parameters that are not on the list are dropped.', 'Parâmetros de query fora da lista são descartados.'),
        l('A handler that changes data must ask the user first.', 'Um handler que altera dados deve perguntar ao usuário antes.'),
      ),
    ),
    section(
      l('Build on your own GitHub Actions', 'Compilar no seu próprio GitHub Actions'),
      p(
        'The template has <code>.github/workflows/mobile.yml</code>. It runs in your repository, under your account, and signs with keys that only your repository has. Tupik runs no build service, and the workflow sends nothing to a store: the result is an artifact you download.',
        'O template traz o <code>.github/workflows/mobile.yml</code>. Ele roda no seu repositório, na sua conta, e assina com chaves que só o seu repositório tem. A Tupik não opera serviço de build, e o workflow não envia nada para loja: o resultado é um artefato que você baixa.',
      ),
      table(
        l('Jobs of the mobile workflow', 'Jobs do workflow mobile'),
        [l('Job', 'Job'), l('When', 'Quando'), l('Runner', 'Runner'), l('Result', 'Resultado')],
        [
          ['<code>check</code>', l('Every push and pull request', 'Todo push e pull request'), '<code>ubuntu-latest</code>', l('Types, tests and both bundles. Sees no key.', 'Tipos, testes e os dois bundles. Não vê nenhuma chave.')],
          ['<code>android</code>', l('Run by hand', 'Rodado à mão'), '<code>ubuntu-latest</code>', l('Signed <code>.aab</code>, or <code>.apk</code> for testers', '<code>.aab</code> assinado, ou <code>.apk</code> para testers')],
          ['<code>ios</code>', l('Run by hand, optional', 'Rodado à mão, opcional'), '<code>macos-latest</code>', l('Signed <code>.ipa</code>', '<code>.ipa</code> assinado')],
        ],
      ),
      orderedList(
        l('Replace <code>com.example</code> in <code>app.config.ts</code>. The identifiers cannot change after the first release.', 'Troque o <code>com.example</code> no <code>app.config.ts</code>. Os identificadores não podem mudar depois da primeira versão.'),
        l('Create the store accounts: Google Play Console and, for iOS, Apple Developer.', 'Crie as contas das lojas: Google Play Console e, para iOS, Apple Developer.'),
        l('Create a free Expo account and an access token. <code>eas build --local</code> compiles on your runner and only asks Expo whether the project exists.', 'Crie uma conta gratuita no Expo e um token de acesso. O <code>eas build --local</code> compila no seu runner e só pergunta ao Expo se o projeto existe.'),
        l('Put the keystore, the certificate and their passwords in the secrets of an environment called <code>mobile-release</code>, with reviewers.', 'Guarde a keystore, o certificado e as senhas nos segredos de um environment chamado <code>mobile-release</code>, com revisores.'),
        l('Run the workflow. <code>versionCode</code> and <code>buildNumber</code> come from the number of the run.', 'Rode o workflow. O <code>versionCode</code> e o <code>buildNumber</code> vêm do número da execução.'),
      ),
      p(
        '<code>docs/release.md</code>, inside the project, has the whole checklist with the name of each secret and variable. If you add your own upload step for Google Play later, sign in with OIDC instead of a stored key.',
        'O <code>docs/release.md</code>, dentro do projeto, tem a lista completa com o nome de cada segredo e variável. Se depois você criar o seu próprio passo de envio ao Google Play, entre com OIDC em vez de guardar uma chave.',
      ),
    ),
    section(
      l('Over-the-air updates', 'Atualizações pelo ar (OTA)'),
      p(
        'The hook does nothing until you configure all of it. The server is <a href="/docs/mobile-updates/">@tupik/mobile-updates</a>, which you run yourself. There is no native installer: that part is yours.',
        'O gancho não faz nada até tudo estar configurado. O servidor é o <a href="/docs/mobile-updates/">@tupik/mobile-updates</a>, que você mesmo roda. Não há instalador nativo: essa parte é sua.',
      ),
      code(updatesCode, 'updates.ts'),
      p(
        'An update is installed only when its signature is good, it was made for this channel, platform and <code>runtimeVersion</code>, it is newer than the running one, and the size and SHA-256 of the bundle and of every asset match. <code>current</code>, the id and the date of the running one, is required: an old update has a good signature too.',
        'Uma atualização só é instalada quando a assinatura confere, ela foi feita para este canal, plataforma e <code>runtimeVersion</code>, é mais nova que a atual, e o tamanho e o SHA-256 do bundle e de cada asset batem. O <code>current</code>, com o id e a data da que está rodando, é obrigatório: uma atualização antiga também tem assinatura válida.',
      ),
    ),
  ],
};

export const mobileGuides: readonly ContentGuide[] = [mobile];
