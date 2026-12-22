import { l } from '../i18n';
import { REPO_URL } from '../site';
import type { PackageLanding } from './types';

const usage = `import { useState } from 'react';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Button, Input, Screen, Select, Switch, Text,
  ThemeProvider, ToastProvider, useToast,
} from '@tupik/ui-native';
import { svgIcons } from '@tupik/ui-native/icons';

const roles = [
  { value: 'editor', label: 'Editor' },
  { value: 'viewer', label: 'Viewer', description: 'Reads, but does not change' },
];

function Invite() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('editor');
  const [updates, setUpdates] = useState(true);
  const send = () => toast.show({ title: 'Invitation sent' });
  return (
    <Screen
      safeTop
      footer={<Button label="Invite" icon="send" variant="primary" onPress={send} />}
    >
      <Text variant="display">Invite your team</Text>
      <Input label="E-mail" icon="mail" value={email} onChangeText={setEmail} />
      <Select label="Role" options={roles} value={role} onChange={setRole} />
      <Switch label="Send me updates" value={updates} onChange={setUpdates} />
    </Screen>
  );
}

function Root() {
  return (
    <ThemeProvider
      scheme="auto"
      brand="signal"
      insets={useSafeAreaInsets()}
      icons={svgIcons}
    >
      <ToastProvider>
        <Invite />
      </ToastProvider>
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <Root />
    </SafeAreaProvider>
  );
}`;

export const uiNative: PackageLanding = {
  slug: 'ui-native',
  name: '@tupik/ui-native',
  icon: 'smartphone',
  tagline: l('The tokens and themes of Tupik UI, as React Native components.', 'Os tokens e temas do Tupik UI, em componentes React Native.'),
  title: l('Your design system, ', 'Seu design system, '),
  accent: l('on the phone.', 'no celular.'),
  lead: l(
    'Accessible components for React Native and Expo, drawn with the same tokens as `@tupik/ui`. The site and the app share colours, spacing, brand and icons, and the motion follows the settings of the phone.',
    'Componentes acessíveis para React Native e Expo, desenhados com os mesmos tokens do `@tupik/ui`. O site e o app dividem cores, espaços, marca e ícones, e o movimento segue os ajustes do celular.',
  ),
  description: l(
    'Tupik UI for React Native and Expo: 25 accessible components, motion, optional icons and a typed theme from the tokens of @tupik/ui. No runtime dependencies.',
    'Tupik UI para React Native e Expo: 25 componentes acessíveis, movimento, ícones opcionais e tema tipado com os tokens do @tupik/ui. Sem dependências em produção.',
  ),
  install: 'npx expo install @tupik/ui-native',
  docs: { label: l('Read the guide', 'Ler o guia'), href: '/docs/ui-native/' },
  links: [
    { label: l('Reference of every prop', 'Referência de todas as props'), href: `${REPO_URL}/tree/main/packages/ui-native#readme` },
    { label: l('Rules for agents', 'Regras para agentes'), href: `${REPO_URL}/blob/main/packages/ui-native/AGENTS.md` },
  ],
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
        'Six screens of the Expo demo, all drawn by this package. The app is in Brazilian Portuguese; these are captures of its web build in Chrome, at 390 by 844.',
        'Seis telas do demo em Expo, todas desenhadas por este pacote. São capturas da versão web no Chrome, em 390 por 844.',
      ),
    },
    image: { src: '/ui-native-screens.webp', width: 2390, height: 844, screenWidth: 390, gap: 10 },
    screens: [
      {
        id: 'catalog',
        title: l('Catalog', 'Catálogo'),
        alt: l('List of breads and sweets as cards with prices, under a segmented filter. One has a badge that says it is out of stock.', 'Lista de pães e doces em cartões com preço, embaixo de um filtro segmentado. Um deles tem um selo de em falta.'),
      },
      {
        id: 'search',
        title: l('Search', 'Busca'),
        alt: l('Search in a sheet over the catalog, with screens and products in two groups, each with its icon.', 'Busca numa folha sobre o catálogo, com telas e produtos em dois grupos, cada um com seu ícone.'),
      },
      {
        id: 'product',
        title: l('Product', 'Produto'),
        alt: l('Product page with tabs, a bar that shows 18 of 24 units reserved and a button to order.', 'Página de produto com abas, uma barra que mostra 18 de 24 unidades reservadas e um botão para encomendar.'),
      },
      {
        id: 'form',
        title: l('Form with errors', 'Formulário com erros'),
        alt: l('Order form with icons in the fields, a stepper for the quantity, a message under each empty required field and the send button at the bottom.', 'Formulário de encomenda com ícones nos campos, um contador para a quantidade, uma mensagem embaixo de cada campo obrigatório vazio e o botão de enviar no rodapé.'),
      },
      {
        id: 'calendar',
        title: l('Date field', 'Campo de data'),
        alt: l('Calendar of December 2026 in a sheet, with the weekends and the days before the first delivery crossed out.', 'Calendário de dezembro de 2026 numa folha, com os fins de semana e os dias antes da primeira entrega riscados.'),
      },
      {
        id: 'appearance',
        title: l('Theme and brand', 'Tema e marca'),
        alt: l('Appearance screen in the dark scheme with the violet brand, two switches and a row with the initials of the account.', 'Tela de aparência no tema escuro com a marca violet, dois interruptores e uma linha com as iniciais da conta.'),
      },
    ],
    source: { label: l('Open the demo source', 'Abrir o código do demo'), href: `${REPO_URL}/tree/main/examples/ui-native-demo` },
  },
  benefits: {
    heading: {
      eyebrow: l('Why this package', 'Por que este pacote'),
      title: l('One set of tokens for the site and the app', 'Um só conjunto de tokens para o site e o app'),
      lead: l('Change of screen, not of design: the values come from the same file as the web CSS.', 'Muda a tela, não o design: os valores vêm do mesmo arquivo que o CSS da web.'),
    },
    items: [
      {
        id: 'tokens',
        icon: 'palette',
        title: l('Generated from the web tokens', 'Gerado dos tokens da web'),
        text: l(
          'Colours, spacing, radius and type come from the configuration of `@tupik/ui`, as typed values in hex and dp. A test fails when the two drift apart.',
          'Cores, espaços, raios e tipografia vêm da configuração do `@tupik/ui`, como valores tipados em hex e dp. Um teste falha quando os dois se separam.',
        ),
      },
      {
        id: 'theme',
        icon: 'moon',
        title: l('Light, dark and your brand', 'Claro, escuro e a sua marca'),
        text: l(
          '`scheme="auto"` follows the system live. Pick one of six brands or pass your own `colors` for each scheme.',
          '`scheme="auto"` segue o sistema na hora. Escolha uma das seis marcas ou passe suas próprias `colors` para cada tema.',
        ),
      },
      {
        id: 'screens',
        icon: 'smartphone',
        title: l('Parts for a complete screen', 'Peças para uma tela completa'),
        text: l(
          '`Screen` handles the safe area, the keyboard and a fixed footer. `ListItem`, `Avatar`, `Divider`, `ProgressBar` and `EmptyState` fill it, and `Sheet` opens over it.',
          'O `Screen` cuida da área segura, do teclado e de um rodapé fixo. `ListItem`, `Avatar`, `Divider`, `ProgressBar` e `EmptyState` preenchem a tela, e o `Sheet` abre por cima.',
        ),
      },
      {
        id: 'fields',
        icon: 'edit',
        title: l('Fields for a real form', 'Campos para um formulário de verdade'),
        text: l(
          '`Select`, `Stepper`, `Checkbox`, `Switch` and `DateField` join an `Input` with icon, prefix, suffix, clear button and password toggle. The error goes in as text, so any Standard Schema works.',
          '`Select`, `Stepper`, `Checkbox`, `Switch` e `DateField` se juntam ao `Input` com ícone, prefixo, sufixo, botão de limpar e de mostrar a senha. O erro entra como texto, então qualquer Standard Schema serve.',
        ),
      },
      {
        id: 'icons',
        icon: 'image',
        title: l('Icons, if you want them', 'Ícones, se você quiser'),
        text: l(
          '`Icon` draws the 277 icons of `@tupik/ui-icons` with `react-native-svg`, an optional peer. Without it, the components write their own marks, such as close and next, as characters.',
          'O `Icon` desenha os 277 ícones do `@tupik/ui-icons` com o `react-native-svg`, um peer opcional. Sem ele, os componentes escrevem as próprias marcas, como fechar e avançar, em caracteres.',
        ),
      },
      {
        id: 'motion',
        icon: 'activity',
        title: l('Motion that knows when to stop', 'Movimento que sabe parar'),
        text: l(
          'Sheets and toasts enter and leave, tabs slide and buttons give in to the press. `usePresence` and `usePressScale` do it for your own components. With reduced motion on, changes are immediate.',
          'Folhas e avisos entram e saem, as abas deslizam e os botões cedem ao toque. `usePresence` e `usePressScale` fazem o mesmo nos seus componentes. Com movimento reduzido, a mudança é imediata.',
        ),
      },
      {
        id: 'a11y',
        icon: 'accessibility',
        title: l('Accessibility in the component', 'Acessibilidade no componente'),
        text: l(
          'Role, name, state and announcements come built in, and a sheet can give the focus back to the button that opened it. A `Button` has a touch target of at least 44 dp in every size.',
          'Papel, nome, estado e anúncios já vêm prontos, e uma folha pode devolver o foco ao botão que a abriu. O `Button` tem área de toque de pelo menos 44 dp em todo tamanho.',
        ),
      },
      {
        id: 'agents',
        icon: 'file-code',
        title: l('A contract for coding agents', 'Um contrato para agentes de código'),
        text: l(
          '`@tupik/ui-native/manifest` lists every component, prop and token as data, and `AGENTS.md` says which one to use and when.',
          '`@tupik/ui-native/manifest` lista cada componente, prop e token como dados, e o `AGENTS.md` diz qual usar e quando.',
        ),
      },
      {
        id: 'limits',
        icon: 'info',
        title: l('What it does not do yet', 'O que ainda não faz'),
        text: l(
          'It is in `0.x`, so a minor release may change the API. `Sheet` has no drag to close, and a toast is drawn below an open sheet. VoiceOver, TalkBack, the smoothness of the motion and the keyboard over a sheet or a `Screen` have not been tried on a device.',
          'Está na `0.x`, então um minor pode mudar a API. O `Sheet` não fecha arrastando, e o aviso aparece por baixo de uma folha aberta. VoiceOver, TalkBack, a fluidez do movimento e o teclado sobre uma folha ou um `Screen` ainda não foram testados num aparelho.',
        ),
      },
    ],
  },
  showcase: {
    heading: {
      eyebrow: l('Usage', 'Uso'),
      title: l('Two providers and a screen', 'Dois providers e uma tela'),
      lead: l('Put the theme at the root of the app, then write screens with typed props.', 'Coloque o tema na raiz do app e escreva as telas com props tipadas.'),
    },
    points: [
      l(
        'The sample uses icons, so it also needs `npx expo install react-native-svg`. To go without them, remove `svgIcons` and the `icon` props.',
        'O exemplo usa ícones, então também precisa de `npx expo install react-native-svg`. Para ficar sem eles, tire o `svgIcons` e as props `icon`.',
      ),
      l('`makeStyles` builds a `StyleSheet` from the tokens, once per theme.', '`makeStyles` monta um `StyleSheet` a partir dos tokens, uma vez por tema.'),
      l('`insets` takes the value of any safe-area library, and screens, sheets and toasts keep out of that space.', '`insets` recebe o valor de qualquer biblioteca de área segura, e telas, folhas e avisos ficam fora desse espaço.'),
      l('`messages={ptBRMessages}` and `locale="pt-BR"` translate the texts the components write.', '`messages={ptBRMessages}` e `locale="pt-BR"` traduzem os textos que os componentes escrevem.'),
      l('Without Expo, install it with `npm i @tupik/ui-native`.', 'Sem Expo, instale com `npm i @tupik/ui-native`.'),
    ],
    code: usage,
    label: 'App.tsx',
  },
  comparison: {
    heading: {
      eyebrow: l('Which one', 'Qual usar'),
      title: l('The app package and the web package', 'O pacote do app e o pacote da web'),
      lead: l('They share the design, not the code. Use each one where it runs.', 'Eles dividem o design, não o código. Use cada um onde ele roda.'),
    },
    columns: ['@tupik/ui-native', '@tupik/ui'],
    rows: [
      { feature: l('Where it runs', 'Onde roda'), cells: [l('React Native and Expo', 'React Native e Expo'), l('Browsers', 'Navegadores')] },
      { feature: l('How you write it', 'Como se escreve'), cells: [l('Components with typed props', 'Componentes com props tipadas'), l('HTML with CSS classes', 'HTML com classes CSS')] },
      { feature: l('Same tokens and brand presets', 'Mesmos tokens e marcas prontas'), cells: [true, true] },
      { feature: l('Same icon set', 'Mesmo conjunto de ícones'), cells: [l('With react-native-svg, optional', 'Com react-native-svg, opcional'), l('With @tupik/ui-icons', 'Com @tupik/ui-icons')] },
      { feature: l('Light and dark themes', 'Tema claro e escuro'), cells: [true, true] },
      { feature: l('Works without React', 'Funciona sem React'), cells: [l('Only the tokens', 'Só os tokens'), true] },
    ],
  },
  cta: {
    title: l('Bring your brand to the app', 'Leve a sua marca para o app'),
    lead: l('Install it, add the theme at the root and write the first screen.', 'Instale, coloque o tema na raiz e escreva a primeira tela.'),
  },
};
