import { l } from '../../i18n';
import { code, list, note, p, section, table, type ContentGuide } from '../../guide-blocks';
import { AGENTS_PATH, DEMO_URL, REFERENCE_PATH, componentHref, snippet } from './shared';

/** /docs/ui-native/: instalação, raiz do app, primeira tela e estrutura das telas. */
export const startGuide: ContentGuide = {
  slug: 'ui-native',
  lead: l(
    'Install the package, put the theme at the root of the app and write a first screen for iOS and Android.',
    'Instale o pacote, coloque o tema na raiz do app e escreva a primeira tela para iOS e Android.',
  ),
  sections: [
    section(
      l('What the package has', 'O que vem no pacote'),
      p(
        '<code>@tupik/ui-native</code> has 25 React Native components, a typed theme and hooks for styles and motion. Colours, spacing, radius and type come from the same file as the CSS of <a href="/ui/">Tupik UI</a>, so the site and the app of a product share one design.',
        'O <code>@tupik/ui-native</code> tem 25 componentes React Native, um tema tipado e hooks para estilo e movimento. Cores, espaçamentos, raios e tipografia vêm do mesmo arquivo que o CSS do <a href="/ui/">Tupik UI</a>, então o site e o app de um produto usam o mesmo design.',
      ),
      p(
        'It is a separate package from <code>@tupik/ui</code>: there are no CSS classes here, and every option is a typed prop.',
        'É um pacote separado do <code>@tupik/ui</code>: aqui não há classes CSS, e toda opção é uma prop tipada.',
      ),
      note(
        'The package is in <code>0.x</code>: a minor release may change its API. Read <a href="/docs/ui-native/accessibility/">what has not been tried on a device yet</a> before you ship with it.',
        'O pacote está na <code>0.x</code>: uma versão minor pode mudar a API. Leia <a href="/docs/ui-native/accessibility/">o que ainda não foi testado num aparelho</a> antes de publicar um app com ele.',
      ),
    ),
    section(
      l('Requirements', 'Requisitos'),
      table(
        l('Requirements of @tupik/ui-native', 'Requisitos do @tupik/ui-native'),
        [l('Package', 'Pacote'), l('Version', 'Versão'), l('What for', 'Para quê')],
        [
          ['<code>react</code>', '<code>&gt;=19.0.0</code>', l('Required.', 'Obrigatório.')],
          [
            '<code>react-native</code>',
            '<code>&gt;=0.81.0</code>',
            l('Required. Shadows need the New Architecture.', 'Obrigatório. As sombras precisam da Nova Arquitetura.'),
          ],
          [
            '<code>react-native-svg</code>',
            '<code>&gt;=15.0.0</code>',
            l('Optional: draws the <a href="/docs/ui-native/icons/">icons</a>.', 'Opcional: desenha os <a href="/docs/ui-native/icons/">ícones</a>.'),
          ],
        ],
      ),
      p(
        'There are no other dependencies and no native code in the package. You do not need an animation or gesture library, a Babel plugin or a CSS file. Metro reads the <code>exports</code> of the package by default since React Native 0.79.',
        'Não há outras dependências nem código nativo no pacote. Você não precisa de biblioteca de animação ou de gestos, de plugin do Babel nem de arquivo CSS. O Metro lê os <code>exports</code> do pacote por padrão desde o React Native 0.79.',
      ),
    ),
    section(
      l('Install with Expo', 'Instalar com Expo'),
      code('npx expo install @tupik/ui-native react-native-svg react-native-safe-area-context', 'terminal'),
      list(
        l(
          'Without icons, leave <code>react-native-svg</code> out. You can add it later.',
          'Sem ícones, deixe o <code>react-native-svg</code> de fora. Dá para adicionar depois.',
        ),
        l(
          '<code>react-native-safe-area-context</code> measures the status bar and the home indicator. The theme takes its value, or the value of any other safe-area library.',
          'O <code>react-native-safe-area-context</code> mede a barra de status e a barra de início. O tema usa os valores dele, ou os de qualquer outra biblioteca de área segura.',
        ),
      ),
    ),
    section(
      l('Install without Expo', 'Instalar sem Expo'),
      code(
        'npm install @tupik/ui-native react-native-svg react-native-safe-area-context\nnpx pod-install',
        'terminal',
      ),
      p(
        '<code>pod-install</code> is for the two libraries with native code, on iOS. Build the app again after it.',
        'O <code>pod-install</code> é para as duas bibliotecas com código nativo, no iOS. Depois, compile o app de novo.',
      ),
    ),
    section(
      l('Set up the root of the app', 'Preparar a raiz do app'),
      p(
        '<code>SafeAreaProvider</code> goes outside, then <code>ThemeProvider</code>, then <code>ToastProvider</code> around the screens. <code>useSafeAreaInsets()</code> only works below <code>SafeAreaProvider</code>, which is why there is a <code>Root</code>.',
        'O <code>SafeAreaProvider</code> fica por fora, depois o <code>ThemeProvider</code> e, em volta das telas, o <code>ToastProvider</code>. O <code>useSafeAreaInsets()</code> só funciona abaixo do <code>SafeAreaProvider</code>, e por isso existe o <code>Root</code>.',
      ),
      snippet('App.tsx'),
      table(
        l('ThemeProvider props', 'Props do ThemeProvider'),
        [l('Prop', 'Prop'), l('Default', 'Padrão'), l('What it does', 'O que faz')],
        [
          [
            '<code>scheme</code>',
            "<code>'auto'</code>",
            l('<code>light</code>, <code>dark</code> or <code>auto</code>, which follows the system live.', '<code>light</code>, <code>dark</code> ou <code>auto</code>, que acompanha o sistema em tempo real.'),
          ],
          [
            '<code>brand</code>',
            "<code>'signal'</code>",
            l('One of the <a href="/docs/ui-native/theme/">six brands</a>.', 'Uma das <a href="/docs/ui-native/theme/">seis marcas</a>.'),
          ],
          [
            '<code>colors</code>',
            '',
            l('Colours of your own brand, for each scheme.', 'Cores da sua própria marca, para cada esquema.'),
          ],
          [
            '<code>insets</code>',
            '',
            l('Safe area of the phone. Screens, sheets and toasts keep out of it.', 'Área segura do celular. Telas, folhas e avisos ficam fora dela.'),
          ],
          [
            '<code>icons</code>',
            '',
            l('What draws the icons, usually <code>svgIcons</code>.', 'Quem desenha os ícones, em geral o <code>svgIcons</code>.'),
          ],
          [
            '<code>fonts</code>',
            '',
            l('Names of font families the app has loaded. The default is the font of the system.', 'Nomes das famílias de fonte que o app carregou. O padrão é a fonte do sistema.'),
          ],
          [
            '<code>locale</code>',
            "<code>'en-US'</code>",
            l('Language tag used to format dates and numbers.', 'Idioma usado para formatar datas e números.'),
          ],
          [
            '<code>messages</code>',
            l('English', 'Inglês'),
            l('The few texts the components write, such as “Close”.', 'Os poucos textos que os componentes escrevem, como “Fechar”.'),
          ],
        ],
      ),
      p(
        `The type of each prop is in the <a href="${componentHref('ThemeProvider')}">reference</a>.`,
        `O tipo de cada prop está na <a href="${componentHref('ThemeProvider')}">referência</a>.`,
      ),
    ),
    section(
      l('Write the first screen', 'Escrever a primeira tela'),
      p(
        '<code>Screen</code> takes care of the background, the safe area, the scroll and the keyboard. What goes in <code>footer</code> stays at the bottom.',
        'O <code>Screen</code> cuida do fundo, da área segura, da rolagem e do teclado. O que fica no <code>footer</code> permanece fixo na parte de baixo.',
      ),
      snippet('InviteScreen.tsx'),
      p(
        '<code>Input</code> has its label, hint and error, and also takes the props of the native <code>TextInput</code>. The toast appears over the screen and leaves after five seconds.',
        'O <code>Input</code> já tem rótulo, dica e erro, e também aceita as props do <code>TextInput</code> nativo. O aviso aparece sobre a tela e sai depois de cinco segundos.',
      ),
    ),
    section(
      l('Organize the screens', 'Organizar as telas'),
      p(
        'The package has no navigation: use the router of the app. With Expo Router, the providers go in the root layout, and the header takes the colours of the theme:',
        'O pacote não tem navegação: use o roteador do app. Com o Expo Router, os providers vão no layout raiz, e o cabeçalho recebe as cores do tema:',
      ),
      snippet('app/_layout.tsx'),
      list(
        l(
          'One <code>Screen</code> per screen. Set <code>safeTop</code> only where there is no header above it.',
          'Um <code>Screen</code> por tela. Ative <code>safeTop</code> só onde não houver cabeçalho acima.',
        ),
        l(
          'With a <code>FlatList</code>, set <code>scroll={false}</code>: the list scrolls by itself.',
          'Com uma <code>FlatList</code>, use <code>scroll={false}</code>: a lista rola sozinha.',
        ),
        l(
          '<code>Tabs</code> switches views inside a screen. The main navigation belongs to the router.',
          'O <code>Tabs</code> alterna vistas dentro de uma tela. A navegação principal é do roteador.',
        ),
        l(
          'The content stops growing at 640 dp and is centred on a tablet. Change it with <code>maxWidth</code>.',
          'O conteúdo para de crescer em 640 dp e, num tablet, fica centralizado. Mude o limite com <code>maxWidth</code>.',
        ),
      ),
      p(
        `The <a href="${DEMO_URL}">demo app</a> keeps its four screens in a plain list, with no router, so the pairing with Expo Router above is a starting point that the repository does not test.`,
        `O <a href="${DEMO_URL}">app de demonstração</a> guarda as quatro telas numa lista simples, sem roteador. A combinação com o Expo Router acima é um ponto de partida, e o repositório não a testa.`,
      ),
    ),
    section(
      l('Next steps', 'Próximos passos'),
      list(
        l(
          '<a href="/docs/ui-native/components/">Components</a>: which one to use for each task.',
          '<a href="/docs/ui-native/components/">Componentes</a>: qual usar em cada tarefa.',
        ),
        l(
          '<a href="/docs/ui-native/forms/">Forms</a>: validation, dates and sending.',
          '<a href="/docs/ui-native/forms/">Formulários</a>: validação, datas e envio.',
        ),
        l(
          '<a href="/docs/ui-native/theme/">Theme and brands</a>: colours, spacing and styles of your own.',
          '<a href="/docs/ui-native/theme/">Tema e marcas</a>: cores, espaçamentos e estilos próprios.',
        ),
        l(
          `<a href="${REFERENCE_PATH}">Component reference</a>: every prop, type and default.`,
          `<a href="${REFERENCE_PATH}">Referência dos componentes</a>: toda prop, tipo e padrão.`,
        ),
        l(
          `<a href="${AGENTS_PATH}">Rules for coding agents</a>: how to write a screen, for people too.`,
          `<a href="${AGENTS_PATH}">Regras para agentes de código</a>: como escrever uma tela, também para pessoas.`,
        ),
      ),
    ),
  ],
};
