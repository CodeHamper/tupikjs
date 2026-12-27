import icons from '@tupik/ui-icons/json';
import { l, type Localized } from '../i18n';
import type { Benefit, CatalogItem, Fact, Heading, LandingLink } from '../landing';
import { isUnreleased, versionLabel } from '../packages';
import { UI_VERSION } from './index';
import { catalogEntries, UI_CATALOG_PATH } from './catalog';
import { uiManifest } from './manifest';

/** Conteúdo da página inicial do Tupik UI (/ui/). Textos curtos, sem travessão. */

/** Ícones no sprite publicado, contados do pacote. */
const ICON_COUNT = icons.length;

/** Componentes no manifesto do pacote. */
const COMPONENT_COUNT = uiManifest.components.length;

export const hero = {
  pill: { badge: l('New', 'Novo'), label: l(`${UI_VERSION} on npm: five packages`, `${UI_VERSION} no npm: cinco pacotes`), href: '/ui/docs/getting-started/' },
  title: l('Interfaces that look designed.', 'Interfaces que parecem desenhadas.'),
  accent: l('From plain HTML.', 'Com HTML puro.'),
  lead: l(
    'Tokens, components, motion and charts in one CSS file, with rules written for people and AI agents. No build step, no dependencies, light and dark out of the box.',
    'Tokens, componentes, animação e gráficos num arquivo CSS, com regras escritas para pessoas e agentes de IA. Sem build e sem dependências, com claro e escuro já incluídos.',
  ),
  primary: { label: l('Get started', 'Começar'), href: '/ui/docs/getting-started/' },
  secondary: { label: l('Browse components', 'Ver componentes'), href: UI_CATALOG_PATH },
  install: 'npm install @tupik/ui',
} as const;

/** Atalhos discretos sob as ações do herói. */
export const heroLinks: readonly LandingLink[] = [
  { label: l('Component catalog', 'Catálogo de componentes'), href: UI_CATALOG_PATH },
  { label: l('Blocks and templates', 'Blocos e templates'), href: '/ui/docs/blocks/' },
  { label: l('For AI agents', 'Para agentes de IA'), href: '/ui/docs/ai-agents/' },
];

/** Números da faixa abaixo do herói. */
export const facts: readonly Fact[] = [
  { value: l(String(COMPONENT_COUNT), String(COMPONENT_COUNT)), label: l('components in one CSS file', 'componentes num arquivo CSS') },
  { value: l('0', '0'), label: l('dependencies', 'dependências') },
  { value: l('6', '6'), label: l('brands, light and dark', 'marcas, claro e escuro') },
  { value: l(String(ICON_COUNT), String(ICON_COUNT)), label: l('icons in one sprite', 'ícones num sprite') },
];

export const bentoHeading: Heading = {
  eyebrow: l('What you get', 'O que vem junto'),
  title: l('Everything a screen needs, already decided.', 'Tudo que uma tela precisa, já decidido.'),
  lead: l(
    'Hierarchy, spacing, states and motion come from the framework, so every page starts at a good place.',
    'Hierarquia, espaço, estados e movimento vêm do framework, então toda página começa num bom lugar.',
  ),
};

/** Cartões do bento: o que o Tupik UI resolve, cada um com destino na doc. O largo leva uma amostra dos componentes reais. */
export const bento: readonly Benefit[] = [
  {
    id: 'components',
    icon: 'layers',
    wide: true,
    preview: [
      { kind: 'button-primary', label: l('Save changes', 'Salvar alterações') },
      { kind: 'button', label: l('Cancel', 'Cancelar') },
      { kind: 'badge-success', label: l('Paid', 'Pago') },
      { kind: 'badge-warning', label: l('Pending', 'Pendente') },
      { kind: 'input', label: l('Search customers', 'Buscar clientes') },
    ],
    title: l('Components with opinions', 'Componentes com opinião'),
    text: l(
      'Buttons, forms, tables, navigation, overlays and app shells with hierarchy and states already decided.',
      'Botões, formulários, tabelas, navegação, sobreposições e app shells com hierarquia e estados já decididos.',
    ),
    href: UI_CATALOG_PATH,
  },
  {
    id: 'charts',
    icon: 'chart-line',
    title: l('Charts from a table', 'Gráficos a partir de uma tabela'),
    text: l('Line, area, bar, donut and gauge that follow the theme.', 'Linha, área, barras, rosca e medidor que seguem o tema.'),
    href: '/ui/docs/charts/',
  },
  {
    id: 'motion',
    icon: 'sparkle',
    title: l('Motion that respects people', 'Animação que respeita as pessoas'),
    text: l('Entrances, stagger, scroll effects and counters. They turn off when reduced motion is on.', 'Entradas, stagger, efeitos de rolagem e contadores. Eles desligam quando o movimento reduzido está ativo.'),
    href: '/ui/docs/motion/',
  },
  {
    id: 'tokens',
    icon: 'droplet',
    title: l('A brand in one number', 'A marca num número'),
    text: l('OKLCH palettes generated from a hue. Change the hue and every shade follows.', 'Paletas OKLCH geradas a partir de um matiz. Troque o matiz e todos os tons acompanham.'),
    href: '/ui/docs/customize/',
  },
  {
    id: 'blocks',
    icon: 'layout',
    title: l('Blocks and templates to start from', 'Blocos e templates para começar'),
    text: l(
      'Heroes, pricing, dashboards, auth and settings ready to copy, so a page never starts blank.',
      'Heróis, preços, painéis, login e configurações prontos para copiar, para nenhuma página começar em branco.',
    ),
    href: '/ui/docs/blocks/',
  },
];

/** Marcas prontas do ui.config.mjs, na ordem dos botões. */
export const brands: readonly { id: string; label: Localized }[] = [
  { id: 'signal', label: l('Signal', 'Sinal') },
  { id: 'violet', label: l('Violet', 'Violeta') },
  { id: 'emerald', label: l('Emerald', 'Esmeralda') },
  { id: 'rose', label: l('Rose', 'Rosa') },
  { id: 'ember', label: l('Ember', 'Brasa') },
  { id: 'graphite', label: l('Graphite', 'Grafite') },
];

/** Arquivos que um agente de IA lê para acertar de primeira. */
export const agentFiles: readonly { href: string; name: string; text: Localized }[] = [
  { href: '/ui/llms.txt', name: 'llms.txt', text: l('Index of every page, one line each.', 'Índice de todas as páginas, uma linha cada.') },
  { href: '/ui/AGENTS.md', name: 'AGENTS.md', text: l('Rules: what to use and what to never do.', 'Regras: o que usar e o que nunca fazer.') },
  { href: '/ui/assets/classes.txt', name: 'classes.txt', text: l('Every valid class. Nothing is invented.', 'Toda classe válida. Nenhuma é inventada.') },
  { href: '/ui/llms-full.txt', name: 'llms-full.txt', text: l('The whole documentation in one file.', 'A documentação inteira num arquivo.') },
];

export const agentPrompt = l(
  `Build the page with Tupik UI (https://tupik.org/ui/llms.txt).
Read AGENTS.md first. Start from a block, use only classes
from classes.txt, colors only through semantic tokens.`,
  `Monte a página com Tupik UI (https://tupik.org/ui/llms.txt).
Leia o AGENTS.md antes. Comece de um bloco, use só classes
do classes.txt e cores só pelos tokens semânticos.`,
);

/** Pacotes do Tupik UI, na ordem de instalação; o do React Native por último, porque não depende dos outros. */
export const packagesHeading: Heading = { eyebrow: l('Packages', 'Pacotes'), title: l('Install only what you use.', 'Instale só o que usar.') };

export const packages: readonly CatalogItem[] = [
  { name: '@tupik/ui', href: '/ui/docs/getting-started/', badge: l('required', 'obrigatório'), code: 'npm i @tupik/ui', text: l('Tokens, base, layout, components and utilities.', 'Tokens, base, layout, componentes e utilitários.') },
  { name: '@tupik/ui-motion', href: '/ui/docs/motion/', badge: l('optional', 'opcional'), code: 'npm i @tupik/ui-motion', text: l('Entrances, stagger, scroll effects, marquee and counters.', 'Entradas, stagger, efeitos de rolagem, faixa e contadores.') },
  { name: '@tupik/ui-charts', href: '/ui/docs/charts/', badge: l('optional', 'opcional'), code: 'npm i @tupik/ui-charts', text: l('SVG charts as one web component.', 'Gráficos SVG num web component.') },
  { name: '@tupik/ui-icons', href: '/ui/docs/icons/', badge: l('optional', 'opcional'), code: 'npm i @tupik/ui-icons', text: l('Stroke icons as a sprite or single files.', 'Ícones de traço em sprite ou arquivos soltos.') },
  { name: '@tupik/ui-blocks', href: '/ui/docs/blocks/', badge: l('optional', 'opcional'), code: 'npm i @tupik/ui-blocks', text: l('Sections and full page templates in HTML.', 'Seções e páginas completas em HTML.') },
  { name: '@tupik/ui-react', href: '/packages/ui-react/', badge: isUnreleased('@tupik/ui-react') ? versionLabel('@tupik/ui-react') : l('optional', 'opcional'), code: 'npm i @tupik/ui @tupik/ui-react', text: l('Typed components and hooks for React and Next.js.', 'Componentes e hooks tipados para React e Next.js.') },
  { name: '@tupik/ui-native', href: '/packages/ui-native/', badge: isUnreleased('@tupik/ui-native') ? versionLabel('@tupik/ui-native') : l('optional', 'opcional'), code: 'npx expo install @tupik/ui-native', text: l('The same design in React Native and Expo apps.', 'O mesmo design em apps React Native e Expo.') },
];

/** Templates da vitrine (arquivos do @tupik/ui-blocks publicados em /ui/templates/). */
export const templates: readonly { file: string; title: Localized }[] = [
  { file: 'landing', title: l('Product landing', 'Landing de produto') },
  { file: 'dashboard', title: l('Dashboard', 'Painel') },
  { file: 'login', title: l('Sign in', 'Entrar') },
  { file: 'settings', title: l('Settings', 'Configurações') },
  { file: 'blog-post', title: l('Blog post', 'Artigo de blog') },
];

export const closing = {
  title: l('Ship the next screen with taste.', 'Entregue a próxima tela com capricho.'),
  lead: l('Read the docs once, or point your agent at llms.txt and let it read for you.', 'Leia a documentação uma vez, ou aponte o seu agente para o llms.txt e deixe que ele leia por você.'),
  primary: { label: l('Read the docs', 'Ler a documentação'), href: '/ui/docs/getting-started/' },
  secondary: { label: l('Open llms.txt', 'Abrir llms.txt'), href: '/ui/llms.txt' },
} as const;

/** Vitrine de componentes ao vivo: itens do catálogo (/ui/components/) mostrados na página inicial, na ordem do mosaico. */
export const showcaseHeading: Heading = {
  eyebrow: l('Live components', 'Componentes ao vivo'),
  title: l('Real components, not screenshots.', 'Componentes de verdade, não capturas de tela.'),
  lead: l(
    'Everything in this frame is plain HTML that uses the classes of `@tupik/ui`. Click the tabs, type in the composer, or switch the theme. It is the same markup you will ship.',
    'Tudo nesta moldura é HTML puro, com as classes do `@tupik/ui`. Clique nas abas, escreva no campo ou troque o tema. É a mesma marcação que você vai entregar.',
  ),
};

/** Ids de itens do catálogo e a largura de cada um no mosaico (colunas de 12). */
export const showcasePanels: readonly { entry: string; span: 4 | 6 | 8 | 12 }[] = [
  { entry: 'button', span: 8 },
  { entry: 'badge', span: 4 },
  { entry: 'message-states', span: 6 },
  { entry: 'tool-call', span: 6 },
  { entry: 'tabs', span: 4 },
  { entry: 'field-basic', span: 4 },
  { entry: 'status', span: 4 },
  { entry: 'composer', span: 12 },
];

export const showcaseActions = {
  primary: {
    label: l(`Open the catalog: ${catalogEntries.length} live examples`, `Abrir o catálogo: ${catalogEntries.length} exemplos ao vivo`),
    href: UI_CATALOG_PATH,
  },
  secondary: { label: l('Read the component docs', 'Ler a documentação dos componentes'), href: '/ui/docs/buttons/' },
} as const;

/** Pilares do sistema: o que vale para todo componente. Cada um aponta para a página que o explica. */
export const pillarsHeading: Heading = {
  eyebrow: l('How it is built', 'Como é feito'),
  title: l('Six decisions behind every component.', 'Seis decisões por trás de cada componente.'),
  lead: l(
    'The same rules hold from a badge to an assistant screen, so what you learn on one component works on the next.',
    'As mesmas regras valem de um badge a uma tela de assistente, então o que você aprende num componente serve no seguinte.',
  ),
};

export interface Pillar {
  id: string;
  icon: string;
  title: Localized;
  text: Localized;
  /** Trecho curto em mono que prova o que o texto diz. */
  proof: string;
  href: string;
}

export const pillars: readonly Pillar[] = [
  {
    id: 'tokens',
    icon: 'palette',
    title: l('Tokens first', 'Tokens primeiro'),
    text: l(
      'Color, space, type, radius and motion are variables. Components read semantic tokens, never a fixed color.',
      'Cor, espaço, tipo, raio e movimento são variáveis. Os componentes leem tokens semânticos, nunca uma cor fixa.',
    ),
    proof: 'color: var(--tk-fg-muted)',
    href: '/ui/docs/concepts/#tokens',
  },
  {
    id: 'themes',
    icon: 'moon',
    title: l('Light, dark and six brands', 'Claro, escuro e seis marcas'),
    text: l(
      'One attribute switches the theme and another the brand, on the page or on a single area.',
      'Um atributo troca o tema e outro a marca, na página ou numa área só.',
    ),
    proof: 'data-theme="dark" data-brand="violet"',
    href: '/ui/docs/concepts/#themes',
  },
  {
    id: 'accessibility',
    icon: 'accessibility',
    title: l('Accessible states', 'Estados acessíveis'),
    text: l(
      'State is written with the ARIA attributes you already need. Focus is always visible and reduced motion is respected.',
      'O estado é escrito com os atributos ARIA que você já precisa. O foco é sempre visível e o movimento reduzido é respeitado.',
    ),
    proof: 'aria-invalid="true" · :focus-visible',
    href: '/ui/docs/design-patterns/#accessibility',
  },
  {
    id: 'zero-dependency',
    icon: 'package',
    title: l('Zero dependencies', 'Zero dependências'),
    text: l(
      'There is one stylesheet and nothing else to install. It needs no build step and no runtime, so it works wherever HTML is rendered.',
      'Uma folha de estilo, e mais nada para instalar. Não precisa de build nem de runtime: funciona onde houver HTML.',
    ),
    proof: '<link rel="stylesheet" href="ui.css">',
    href: '/ui/docs/getting-started/#install',
  },
  {
    id: 'progressive',
    icon: 'zap',
    title: l('CSS first, script optional', 'CSS primeiro, script opcional'),
    text: l(
      'Most components are only CSS. `ui.js` adds behavior where HTML alone cannot: tabs, menus, toasts, copy and the composer.',
      'A maioria dos componentes é só CSS. O `ui.js` acrescenta comportamento onde o HTML sozinho não dá conta: abas, menus, toasts, cópia e o campo de escrita.',
    ),
    proof: '<script src="ui.js" defer></script>',
    href: '/ui/docs/concepts/#js',
  },
  {
    id: 'contract',
    icon: 'braces',
    title: l('A contract for people and agents', 'Um contrato para pessoas e agentes'),
    text: l(
      'Every component declares its classes, states, attributes and usage rules in a manifest. Every page is also published as Markdown.',
      'Cada componente declara suas classes, estados, atributos e regras de uso num manifesto. Toda página também é publicada em Markdown.',
    ),
    proof: '/ui/manifest.json',
    href: '/ui/docs/ai-agents/#files',
  },
];

/** A mesma marcação nos dois temas, lado a lado, na seção de pilares. */
export const themePair = {
  caption: l('The same HTML in both themes.', 'O mesmo HTML nos dois temas.'),
  light: l('Light', 'Claro'),
  dark: l('Dark', 'Escuro'),
  title: l('Invoice #2041', 'Fatura #2041'),
  status: l('Paid', 'Paga'),
  field: l('Send receipt to', 'Enviar recibo para'),
  remind: l('Remind me before the due date', 'Lembrar antes do vencimento'),
  cancel: l('Cancel', 'Cancelar'),
  send: l('Send receipt', 'Enviar recibo'),
} as const;
