import { AGENTS_PATH, CHANGELOG_URL, DEMO_URL, REFERENCE_PATH, componentHref } from '../content/ui-native/shared';
import { snippets } from '../content/ui-native/snippets';
import { l } from '../i18n';
import type { LandingPart, PackageLanding } from './types';

const NPM_URL = 'https://www.npmjs.com/package/@tupik/ui-native';

/** Cada componente aponta para a entrada dele na referência. */
const parts = (...names: readonly string[]): readonly LandingPart[] => names.map((name) => ({ name, href: componentHref(name) }));

/** Arquivo de uma tela do demo no GitHub, com o nome dele no texto do link. */
const demoFile = (file: string) => ({
  label: l(`Code of ${file.split('/').at(-1)}`, `Código do ${file.split('/').at(-1)}`),
  href: `${DEMO_URL.replace('/tree/', '/blob/')}/${file}`,
});

export const uiNative: PackageLanding = {
  slug: 'ui-native',
  name: '@tupik/ui-native',
  icon: 'smartphone',
  tagline: l('The tokens and themes of Tupik UI, as React Native components.', 'Os tokens e temas do Tupik UI, em componentes React Native.'),
  title: l('React Native components ', 'Componentes React Native '),
  accent: l('in your brand.', 'com a sua marca.'),
  lead: l(
    '25 accessible components for Expo and React Native, with the colours, spacing and icons of Tupik UI. Set the theme once, and the app matches your site in light and in dark.',
    '25 componentes acessíveis para Expo e React Native, com as cores, os espaçamentos e os ícones do Tupik UI. Defina o tema uma vez, e o app combina com o seu site no claro e no escuro.',
  ),
  description: l(
    'Tupik UI for React Native and Expo: 25 accessible components, motion, optional icons and a typed theme from the tokens of @tupik/ui. No runtime dependencies.',
    'Tupik UI para React Native e Expo: 25 componentes acessíveis, movimento, ícones opcionais e tema tipado com os tokens do @tupik/ui. Sem dependências em produção.',
  ),
  install: 'npx expo install @tupik/ui-native',
  docs: { label: l('Read the guide', 'Ler o guia'), href: '/docs/ui-native/' },
  secondary: { label: l('See the 25 components', 'Ver os 25 componentes'), href: '#components' },
  links: [
    { label: l('Every prop, in the reference', 'Todas as props, na referência'), href: REFERENCE_PATH },
    { label: l('Package on npm', 'Pacote no npm'), href: NPM_URL },
  ],
  heroScreens: ['calendar', 'catalog', 'appearance'],
  facts: [
    { value: l('25', '25'), label: l('components, from Text to CommandPalette', 'componentes, do Text ao CommandPalette') },
    { value: l('0', '0'), label: l('runtime dependencies; the icons use an optional peer', 'dependências em produção; os ícones usam um peer opcional') },
    { value: l('6', '6'), label: l('brand presets, in light and dark', 'marcas prontas, no claro e no escuro') },
    { value: l('0.81+', '0.81+'), label: l('React Native, with React 19 or later', 'React Native, com React 19 ou mais novo') },
  ],
  demo: {
    kind: 'app-screens',
    heading: {
      eyebrow: l('The demo app', 'O app de demonstração'),
      title: l('A bakery that takes orders', 'Uma padaria que recebe encomendas'),
      lead: l(
        'Pick a screen of the Expo demo to see what it is made of. The app is in Brazilian Portuguese, and these are captures of its web build in Chrome, not of a phone.',
        'Escolha uma tela do demo em Expo para ver do que ela é feita. O app está em português do Brasil. Estas são capturas da versão web no Chrome, não de um celular.',
      ),
    },
    image: { src: '/ui-native-screens.webp', width: 2390, height: 844, screenWidth: 390, gap: 10 },
    screens: [
      {
        id: 'catalog',
        title: l('Catalog', 'Catálogo'),
        alt: l('List of breads and sweets as cards with prices, under a segmented filter. One has a badge that says it is out of stock.', 'Lista de pães e doces em cartões com preço, embaixo de um filtro segmentado. Um deles tem um selo de em falta.'),
        text: l(
          'The filter is a segmented `Tabs`. The list has its own states for waiting, empty and failed, and you pull it to refresh.',
          'O filtro é um `Tabs` segmentado. A lista tem estados próprios de espera, vazia e com erro, e se atualiza ao puxar.',
        ),
        uses: ['Screen', 'Tabs', 'Card', 'Badge', 'Skeleton', 'EmptyState', 'Text'],
        source: demoFile('src/screens/Catalog.tsx'),
      },
      {
        id: 'search',
        title: l('Search', 'Busca'),
        alt: l('Search in a sheet over the catalog, with screens and products in two groups, each with its icon.', 'Busca numa folha sobre o catálogo, com telas e produtos em dois grupos, cada um com seu ícone.'),
        text: l(
          'One field finds screens and products, from any place in the app. With a keyboard, use the arrows and Enter.',
          'Um só campo encontra telas e produtos, de qualquer lugar do app. Com teclado, use as setas e o Enter.',
        ),
        uses: ['CommandPalette', 'Button', 'ThemeProvider', 'ToastProvider'],
        source: demoFile('src/App.tsx'),
      },
      {
        id: 'product',
        title: l('Product', 'Produto'),
        alt: l('Product page with tabs, a bar that shows 18 of 24 units reserved and a button to order.', 'Página de produto com abas, uma barra que mostra 18 de 24 unidades reservadas e um botão para encomendar.'),
        text: l(
          'The delivery details open in a `Sheet`, which gives the focus back to the button that opened it.',
          'Os detalhes da entrega abrem num `Sheet`, que devolve o foco ao botão que o abriu.',
        ),
        uses: ['Screen', 'Tabs', 'Card', 'Badge', 'ProgressBar', 'Button', 'Sheet', 'Text'],
        source: demoFile('src/screens/ProductDetail.tsx'),
      },
      {
        id: 'form',
        title: l('Form with errors', 'Formulário com erros'),
        alt: l('Order form with icons in the fields, a stepper for the quantity, a message under each empty required field and the send button at the bottom.', 'Formulário de encomenda com ícones nos campos, um contador para a quantidade, uma mensagem embaixo de cada campo obrigatório vazio e o botão de enviar no rodapé.'),
        text: l(
          'Each message comes from the same schema that validates the order on the server. The button stays in the footer of the `Screen`.',
          'Cada mensagem vem do mesmo schema que valida o pedido no servidor. O botão fica no rodapé do `Screen`.',
        ),
        uses: ['Screen', 'Input', 'Stepper', 'DateField', 'Select', 'Checkbox', 'Alert', 'Button', 'Text'],
        source: demoFile('src/screens/OrderForm.tsx'),
      },
      {
        id: 'calendar',
        title: l('Date field', 'Campo de data'),
        alt: l('Calendar of December 2026 in a sheet, with the weekends and the days before the first delivery crossed out.', 'Calendário de dezembro de 2026 numa folha, com os fins de semana e os dias antes da primeira entrega riscados.'),
        text: l(
          'The bakery does not deliver on weekends, so `disabledDays` crosses them out. The value is a plain `YYYY-MM-DD`, with no time zone.',
          'A padaria não entrega no fim de semana, então o `disabledDays` risca esses dias. O valor é um `YYYY-MM-DD` simples, sem fuso horário.',
        ),
        uses: ['DateField'],
        source: demoFile('src/screens/OrderForm.tsx'),
      },
      {
        id: 'appearance',
        title: l('Theme and brand', 'Tema e marca'),
        alt: l('Appearance screen in the dark scheme with the violet brand, two switches and a row with the initials of the account.', 'Tela de aparência no tema escuro com a marca violet, dois interruptores e uma linha com as iniciais da conta.'),
        text: l(
          'The person changes the scheme and the brand, and the whole app follows at once. Here it is dark, with the violet brand.',
          'A pessoa troca o tema e a marca, e o app inteiro acompanha na hora. Aqui está no escuro, com a marca violet.',
        ),
        uses: ['Screen', 'Card', 'Tabs', 'Button', 'Switch', 'ListItem', 'Avatar', 'Divider', 'Icon', 'Loading', 'Text'],
        source: demoFile('src/screens/Appearance.tsx'),
      },
    ],
    source: { label: l('Open the demo source', 'Abrir o código do demo'), href: DEMO_URL },
  },
  parts: {
    heading: {
      eyebrow: l('What is inside', 'O que vem dentro'),
      title: l('25 components, by task', '25 componentes, por tarefa'),
      lead: l('Each name opens its props, types and defaults.', 'Cada nome abre as props, os tipos e os padrões dele.'),
    },
    groups: [
      {
        id: 'structure',
        icon: 'layout',
        title: l('Structure and text', 'Estrutura e texto'),
        text: l(
          '`Screen` takes care of the safe area, the scroll, the keyboard and a fixed footer. The others fill it.',
          'O `Screen` cuida da área segura, da rolagem, do teclado e de um rodapé fixo. Os outros preenchem a tela.',
        ),
        parts: parts('Screen', 'Text', 'Icon', 'Card', 'ListItem', 'Divider', 'Avatar'),
      },
      {
        id: 'fields',
        icon: 'edit',
        title: l('Fields', 'Campos'),
        text: l(
          'Each one brings its own label. `Field` puts a label, a hint and an error around a control of your own.',
          'Cada um já traz o rótulo. O `Field` põe rótulo, dica e erro em volta de um controle seu.',
        ),
        parts: parts('Input', 'Select', 'DateField', 'Stepper', 'Checkbox', 'Switch', 'Field'),
      },
      {
        id: 'status',
        icon: 'bell',
        title: l('Status and waiting', 'Estado e espera'),
        text: l(
          'For the moments between one screen and the next: loading, empty, failed and done.',
          'Para os momentos entre uma tela e outra: carregando, vazia, com erro e pronta.',
        ),
        parts: parts('Badge', 'Alert', 'ToastProvider', 'EmptyState', 'Skeleton', 'Loading', 'ProgressBar'),
      },
      {
        id: 'actions',
        icon: 'send',
        title: l('Actions and navigation', 'Ações e navegação'),
        text: l(
          '`Sheet` is also the dialog that confirms a decision. The routes stay with the router of the app.',
          'O `Sheet` também é o diálogo que confirma uma decisão. As rotas ficam com o roteador do app.',
        ),
        parts: parts('Button', 'Tabs', 'Sheet', 'CommandPalette'),
      },
    ],
    more: { label: l('Which component to use, with examples', 'Qual componente usar, com exemplos'), href: '/docs/ui-native/components/' },
  },
  benefits: {
    heading: {
      eyebrow: l('Why this package', 'Por que este pacote'),
      title: l('One design for the site and the app', 'Um só design para o site e o app'),
    },
    items: [
      {
        id: 'tokens',
        icon: 'palette',
        wide: true,
        title: l('The same file as the web CSS', 'O mesmo arquivo do CSS da web'),
        text: l(
          'Colours, spacing, radius and type are generated from the configuration of `@tupik/ui`, as typed values in hex and dp. A test fails when the two drift apart.',
          'Cores, espaçamentos, raios e tipografia são gerados a partir da configuração do `@tupik/ui`, como valores tipados em hex e dp. Um teste falha quando os dois deixam de coincidir.',
        ),
        href: '/docs/ui-native/theme/',
      },
      {
        id: 'theme',
        icon: 'moon',
        title: l('Light, dark and your brand', 'Claro, escuro e a sua marca'),
        text: l(
          '`scheme="auto"` follows the system live. Pick one of six brands or pass your own `colors`.',
          '`scheme="auto"` acompanha o sistema em tempo real. Escolha uma das seis marcas ou passe suas próprias `colors`.',
        ),
        href: '/docs/ui-native/theme/',
      },
      {
        id: 'forms',
        icon: 'check-circle',
        title: l('One schema for form and server', 'Um schema para o formulário e o servidor'),
        text: l(
          'A field takes its `error` as text, so any Standard Schema works, the one of your API included.',
          'O campo recebe o `error` como texto, então qualquer Standard Schema serve, inclusive o da sua API.',
        ),
        href: '/docs/ui-native/forms/',
      },
      {
        id: 'a11y',
        icon: 'accessibility',
        title: l('Accessibility in the component', 'Acessibilidade no componente'),
        text: l(
          'Role, name, state and announcements come built in. Touch targets have at least 44 dp, except for the calendar on very narrow screens.',
          'Papel, nome, estado e anúncios já vêm prontos. As áreas de toque têm pelo menos 44 dp, exceto no calendário em telas muito estreitas.',
        ),
        href: '/docs/ui-native/accessibility/',
      },
      {
        id: 'motion',
        icon: 'activity',
        title: l('Motion that knows when to stop', 'Movimento que sabe parar'),
        text: l(
          'With reduced motion on, changes are immediate. `usePresence` and `usePressScale` do the same for your own components.',
          'Com movimento reduzido, a mudança é imediata. `usePresence` e `usePressScale` fazem o mesmo nos seus componentes.',
        ),
        href: '/docs/ui-native/motion/',
      },
      {
        id: 'icons',
        icon: 'image',
        title: l('Icons, if you want them', 'Ícones, se você quiser'),
        text: l(
          'The 277 icons of `@tupik/ui-icons`, drawn with `react-native-svg`. It is an optional peer: the components also work without it.',
          'Os 277 ícones do `@tupik/ui-icons`, desenhados com o `react-native-svg`. É um peer opcional: os componentes também funcionam sem ele.',
        ),
        href: '/docs/ui-native/icons/',
      },
      {
        id: 'agents',
        icon: 'file-code',
        wide: true,
        title: l('A contract for coding agents', 'Um contrato para agentes de código'),
        text: l(
          '`AGENTS.md` says which component to use and when. `@tupik/ui-native/manifest` lists every component, prop and token as data, and strict TypeScript refuses what is not there.',
          'O `AGENTS.md` diz qual componente usar e quando. O `@tupik/ui-native/manifest` lista cada componente, prop e token como dados, e o TypeScript estrito recusa o que não existe.',
        ),
        href: AGENTS_PATH,
      },
    ],
  },
  start: {
    heading: {
      eyebrow: l('Get started', 'Primeiros passos'),
      title: l('From install to the first screen', 'Da instalação à primeira tela'),
      lead: l('Three steps, with files you can paste into a new project.', 'Três passos, com arquivos para colar num projeto novo.'),
    },
    steps: [
      {
        id: 'install',
        title: l('Install the package and its two companions', 'Instale o pacote e os dois que andam com ele'),
        text: l(
          '`react-native-safe-area-context` measures the edges of the phone and `react-native-svg` draws the icons. To go without icons, leave `react-native-svg` out and remove `svgIcons` and the `icon` props below.',
          'O `react-native-safe-area-context` mede as bordas do celular e o `react-native-svg` desenha os ícones. Para ficar sem ícones, não instale o `react-native-svg` e tire o `svgIcons` e as props `icon` abaixo.',
        ),
        code: [
          { label: 'Expo', code: 'npx expo install @tupik/ui-native react-native-svg react-native-safe-area-context' },
          { label: 'React Native CLI', code: 'npm install @tupik/ui-native react-native-svg react-native-safe-area-context\nnpx pod-install' },
        ],
      },
      {
        id: 'root',
        title: l('Put the theme at the root', 'Coloque o tema na raiz'),
        text: l('Change `brand` here and every screen follows.', 'Troque a `brand` aqui e todas as telas acompanham.'),
        code: [{ label: 'App.tsx', code: snippets['App.tsx'] }],
      },
      {
        id: 'screen',
        title: l('Write a screen', 'Escreva uma tela'),
        text: l('A field, a button that stays at the bottom and a toast.', 'Um campo, um botão fixo na parte de baixo e um aviso.'),
        code: [{ label: 'InviteScreen.tsx', code: snippets['InviteScreen.tsx'] }],
      },
    ],
    more: [
      { label: l('Continue in the guide', 'Continuar no guia'), href: '/docs/ui-native/' },
      { label: l('Build a complete form', 'Montar um formulário completo'), href: '/docs/ui-native/forms/' },
    ],
  },
  comparison: {
    heading: {
      eyebrow: l('Which one', 'Qual usar'),
      title: l('The app package and the web package', 'O pacote do app e o pacote da web'),
      lead: l('They share the design, not the code. Use each one where it runs.', 'Eles dividem o design, não o código. Use cada um onde ele roda.'),
    },
    columns: ['@tupik/ui-native', '@tupik/ui'],
    rows: [
      { feature: l('Choose it for', 'Escolha para'), cells: [l('An app for iOS and Android', 'Um app para iOS e Android'), l('A site or a web app', 'Um site ou um app web')] },
      { feature: l('How you write it', 'Como se escreve'), cells: [l('Components with typed props', 'Componentes com props tipadas'), l('HTML with CSS classes', 'HTML com classes CSS')] },
      { feature: l('Same tokens and brand presets', 'Mesmos tokens e marcas prontas'), cells: [true, true] },
      { feature: l('Same icon set', 'Mesmo conjunto de ícones'), cells: [l('With react-native-svg, optional', 'Com react-native-svg, opcional'), l('With @tupik/ui-icons', 'Com @tupik/ui-icons')] },
      { feature: l('Light and dark themes', 'Tema claro e escuro'), cells: [true, true] },
      { feature: l('Works without React', 'Funciona sem React'), cells: [l('Only the tokens', 'Só os tokens'), true] },
    ],
  },
  faq: {
    heading: {
      eyebrow: l('Before you ship', 'Antes de publicar'),
      title: l('What to know first', 'O que saber antes'),
    },
    items: [
      {
        id: 'stable',
        question: l('Is it ready for production?', 'Já dá para usar em produção?'),
        answer: l(
          'It is on npm in `0.x`, so a minor release may change the API; the changelog lists every change. Pin the version and test your screens on a phone before you ship.',
          'Ele está no npm na `0.x`, então uma versão minor pode mudar a API. O changelog lista toda mudança. Fixe a versão e teste as suas telas num celular antes de publicar.',
        ),
        link: { label: l('Read the changelog', 'Ler o changelog'), href: CHANGELOG_URL },
      },
      {
        id: 'devices',
        question: l('Was it tested on a real phone?', 'Foi testado num celular de verdade?'),
        answer: l(
          'Not yet. The checks so far are the types, the tests with simulated native views, the Android and iOS bundles of the demo and its web version in Chrome. VoiceOver, TalkBack, the smoothness of the motion and the keyboard over a `Sheet` or a `Screen` with `footer` still need a device.',
          'Ainda não. Até aqui foram verificados os tipos, os testes com views nativas simuladas, os bundles de Android e iOS do demo e a versão web dele no Chrome. VoiceOver, TalkBack, a fluidez do movimento e o teclado sobre um `Sheet` ou um `Screen` com `footer` ainda precisam de um aparelho.',
        ),
        link: { label: l('What was checked', 'O que foi verificado'), href: '/docs/ui-native/accessibility/' },
      },
      {
        id: 'limits',
        question: l('What does it not do yet?', 'O que ele ainda não faz?'),
        answer: l(
          'A `Sheet` does not close by dragging, iOS shows one at a time, and a toast is drawn below an open `Sheet`. Shadows need the New Architecture and, on Android, version 9 or later.',
          'O `Sheet` não fecha ao ser arrastado, o iOS mostra um por vez, e o aviso aparece por baixo de um `Sheet` aberto. As sombras precisam da Nova Arquitetura e, no Android, da versão 9 ou superior.',
        ),
        link: { label: l('Known limits', 'Limites conhecidos'), href: '/docs/ui-native/accessibility/' },
      },
      {
        id: 'web',
        question: l('Do I need to use @tupik/ui on the web?', 'Preciso usar o @tupik/ui na web?'),
        answer: l(
          'No. The package works alone and brings its own tokens. If your site uses `@tupik/ui`, both start from the same design.',
          'Não. O pacote funciona sozinho e já traz os tokens. Se o seu site usa o `@tupik/ui`, os dois partem do mesmo design.',
        ),
      },
      {
        id: 'language',
        question: l('Can the components speak my language?', 'Os componentes falam o meu idioma?'),
        answer: l(
          'Your labels are yours. For the few texts the components write, such as “Close”, English is the default and Portuguese is included: `messages={ptBRMessages}` with `locale="pt-BR"`. For another language, pass your own `messages`.',
          'Os rótulos são seus. Para os poucos textos que os componentes escrevem, como “Fechar”, o padrão é o inglês e o português já vem incluído: `messages={ptBRMessages}` com `locale="pt-BR"`. Para outro idioma, passe as suas `messages`.',
        ),
      },
    ],
  },
  cta: {
    title: l('Bring your brand to the app', 'Leve a sua marca para o app'),
    lead: l('Follow the guide to the first screen, or start from the code of the demo.', 'Siga o guia até a primeira tela, ou comece pelo código do demo.'),
    links: [
      { label: l('Demo app', 'App de demonstração'), href: DEMO_URL },
      { label: l('npm', 'npm'), href: NPM_URL },
      { label: l('Rules for agents', 'Regras para agentes'), href: AGENTS_PATH },
      { label: l('Component reference', 'Referência dos componentes'), href: REFERENCE_PATH },
    ],
  },
};
