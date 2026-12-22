import { l } from '../i18n';
import { REPO_URL } from '../site';
import type { PackageLanding } from './types';

const usage = `import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Input, Text, ThemeProvider, ToastProvider, makeStyles, useToast } from '@tupik/ui-native';

const useStyles = makeStyles(({ colors, space, insets }) => ({
  screen: {
    flex: 1,
    gap: space[4],
    padding: space[4],
    paddingTop: insets.top + space[4],
    backgroundColor: colors.canvas,
  },
}));

function Invite() {
  const styles = useStyles();
  const toast = useToast();
  const [email, setEmail] = useState('');
  return (
    <View style={styles.screen}>
      <Text variant="display">Invite your team</Text>
      <Input label="E-mail" value={email} onChangeText={setEmail} keyboardType="email-address" autoComplete="email" />
      <Button label="Invite" variant="primary" onPress={() => toast.show({ title: 'Invitation sent' })} />
    </View>
  );
}

function Root() {
  return (
    <ThemeProvider scheme="auto" brand="signal" insets={useSafeAreaInsets()}>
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
    'Accessible components for React Native and Expo, drawn with the same tokens as `@tupik/ui`. The site and the app share colours, spacing and brand, with no native code to link.',
    'Componentes acessíveis para React Native e Expo, desenhados com os mesmos tokens do `@tupik/ui`. O site e o app dividem cores, espaços e marca, sem código nativo para linkar.',
  ),
  description: l(
    'Tupik UI for React Native and Expo: 14 accessible components and a typed theme built from the design tokens of @tupik/ui. Light, dark and six brands, no runtime dependencies.',
    'Tupik UI para React Native e Expo: 14 componentes acessíveis e um tema tipado, feitos dos tokens do @tupik/ui. Claro, escuro e seis marcas, sem dependências em produção.',
  ),
  install: 'npx expo install @tupik/ui-native',
  docs: { label: l('Read the component reference', 'Ler a referência dos componentes'), href: `${REPO_URL}/tree/main/packages/ui-native#readme` },
  facts: [
    { value: l('14', '14'), label: l('components, from Text to CommandPalette', 'componentes, do Text ao CommandPalette') },
    { value: l('0', '0'), label: l('runtime dependencies', 'dependências em produção') },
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
        alt: l('List of breads and sweets as cards with prices, under a segmented filter.', 'Lista de pães e doces em cartões com preço, embaixo de um filtro segmentado.'),
      },
      {
        id: 'sheet',
        title: l('Product and sheet', 'Produto e folha'),
        alt: l('Product page with a sheet over it that explains how delivery works.', 'Página de produto com uma folha por cima que explica a entrega.'),
      },
      {
        id: 'form',
        title: l('Form with errors', 'Formulário com erros'),
        alt: l('Order form with a message under each empty required field.', 'Formulário de encomenda com uma mensagem embaixo de cada campo obrigatório vazio.'),
      },
      {
        id: 'calendar',
        title: l('Date field', 'Campo de data'),
        alt: l('Calendar of January 2027 in a sheet, with the weekends crossed out.', 'Calendário de janeiro de 2027 numa folha, com os fins de semana riscados.'),
      },
      {
        id: 'appearance',
        title: l('Theme and brand', 'Tema e marca'),
        alt: l('Appearance screen in the dark scheme with the violet brand and samples of buttons.', 'Tela de aparência no tema escuro com a marca violet e amostras de botões.'),
      },
      {
        id: 'dark',
        title: l('Catalog in dark', 'Catálogo no escuro'),
        alt: l('The same catalog in the dark scheme, with a toast that confirms the order.', 'O mesmo catálogo no tema escuro, com um aviso que confirma o pedido.'),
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
        id: 'a11y',
        icon: 'accessibility',
        title: l('Accessibility in the component', 'Acessibilidade no componente'),
        text: l(
          'Role, name, state, announcements and reduced motion come built in. A `Button` has a touch target of at least 44 dp in every size.',
          'Papel, nome, estado, anúncios e movimento reduzido já vêm prontos. O `Button` tem área de toque de pelo menos 44 dp em todo tamanho.',
        ),
      },
      {
        id: 'light',
        icon: 'package',
        title: l('Only React Native underneath', 'Só React Native por baixo'),
        text: l(
          'React and React Native are peers. There is no other dependency and no native module, so there is nothing to link.',
          'React e React Native são peers. Não há outra dependência nem módulo nativo, então não há nada para linkar.',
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
          'It is in `0.x`, so a minor release may change the API. `Sheet` has no drag to close, a toast is drawn below an open sheet, and VoiceOver and TalkBack have not been tried on a device.',
          'Está na `0.x`, então um minor pode mudar a API. O `Sheet` não fecha arrastando, o aviso aparece por baixo de uma folha aberta, e o VoiceOver e o TalkBack ainda não foram testados num aparelho.',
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
      l('`makeStyles` builds a `StyleSheet` from the tokens, once per theme.', '`makeStyles` monta um `StyleSheet` a partir dos tokens, uma vez por tema.'),
      l('`insets` takes the value of any safe-area library, and sheets and toasts keep out of that space.', '`insets` recebe o valor de qualquer biblioteca de área segura, e folhas e avisos ficam fora desse espaço.'),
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
      { feature: l('Light and dark themes', 'Tema claro e escuro'), cells: [true, true] },
      { feature: l('Works without React', 'Funciona sem React'), cells: [l('Only the tokens', 'Só os tokens'), true] },
    ],
  },
  cta: {
    title: l('Bring your brand to the app', 'Leve a sua marca para o app'),
    lead: l('Install it, add the theme at the root and write the first screen.', 'Instale, coloque o tema na raiz e escreva a primeira tela.'),
  },
};
