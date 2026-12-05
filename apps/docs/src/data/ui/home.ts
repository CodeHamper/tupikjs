import { l, type Localized } from '../i18n';

/** Conteúdo da página inicial do Tupik UI (/ui/). Textos curtos, sem travessão. */

export const hero = {
  pill: l('Motion and charts packages', 'Pacotes de animação e gráficos'),
  title: l('Interfaces that look designed.', 'Interfaces que parecem desenhadas.'),
  titleAccent: l('From plain HTML.', 'Com HTML puro.'),
  lead: l(
    'Tokens, components, motion and charts in one CSS file, with rules written for people and AI agents. No build step, no dependencies, light and dark out of the box.',
    'Tokens, componentes, animação e gráficos num arquivo CSS, com regras escritas para pessoas e agentes de IA. Sem build, sem dependências, claro e escuro de fábrica.',
  ),
  primary: l('Get started', 'Começar'),
  secondary: l('Browse components', 'Ver componentes'),
  install: 'npm install @tupik/ui',
} as const;

/** Números da faixa abaixo do herói. */
export const facts: readonly { value: string; label: Localized }[] = [
  { value: '1', label: l('CSS file, optional script', 'arquivo CSS, script opcional') },
  { value: '0', label: l('dependencies', 'dependências') },
  { value: '6', label: l('brands, light and dark', 'marcas, claro e escuro') },
  { value: '120+', label: l('icons in one sprite', 'ícones num sprite') },
];

/** Cartões do bento: o que o Tupik UI resolve, cada um com destino na doc. */
export interface BentoItem {
  id: 'components' | 'motion' | 'charts' | 'tokens' | 'blocks';
  title: Localized;
  text: Localized;
  href: string;
  /** Classe de tamanho do bento (core): ocupa 2 colunas no desktop. */
  wide?: boolean;
  /** Amostra decorativa dos componentes reais, para o cartão largo não ficar vazio. */
  preview?: readonly BentoPreviewItem[];
}

/** Peça da amostra: um botão, um selo ou um campo, com o rótulo nos dois idiomas. */
export interface BentoPreviewItem {
  kind: 'button-primary' | 'button' | 'badge-success' | 'badge-warning' | 'input';
  label: Localized;
}

export const bento: readonly BentoItem[] = [
  {
    id: 'components',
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
    href: '/ui/docs/buttons/',
  },
  {
    id: 'charts',
    title: l('Charts from a table', 'Gráficos a partir de uma tabela'),
    text: l('Line, area, bar, donut and gauge that follow the theme.', 'Linha, área, barras, rosca e medidor que seguem o tema.'),
    href: '/ui/docs/charts/',
  },
  {
    id: 'motion',
    title: l('Motion that respects people', 'Animação que respeita as pessoas'),
    text: l('Entrances, stagger, scroll and counters. Off when reduced motion is on.', 'Entradas, stagger, rolagem e contadores. Desliga com movimento reduzido.'),
    href: '/ui/docs/motion/',
  },
  {
    id: 'tokens',
    title: l('A brand in one number', 'A marca num número'),
    text: l('OKLCH palettes generated from a hue. Change it and every shade follows.', 'Paletas OKLCH geradas de um matiz. Troque e todos os tons acompanham.'),
    href: '/ui/docs/customize/',
  },
  {
    id: 'blocks',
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
  { href: '/ui/AGENTS.md', name: 'AGENTS.md', text: l('Rules: what to use, what never to do.', 'Regras: o que usar e o que nunca fazer.') },
  { href: '/ui/assets/classes.txt', name: 'classes.txt', text: l('Every valid class. Nothing invented.', 'Toda classe válida. Nada inventado.') },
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

/** Pacotes publicados, na ordem de instalação. */
export const packages: readonly { name: string; text: Localized; href: string; size: Localized }[] = [
  { name: '@tupik/ui', href: '/ui/docs/getting-started/', size: l('required', 'obrigatório'), text: l('Tokens, base, layout, components and utilities.', 'Tokens, base, layout, componentes e utilitários.') },
  { name: '@tupik/ui-motion', href: '/ui/docs/motion/', size: l('optional', 'opcional'), text: l('Entrances, stagger, scroll effects, marquee and counters.', 'Entradas, stagger, efeitos de rolagem, faixa e contadores.') },
  { name: '@tupik/ui-charts', href: '/ui/docs/charts/', size: l('optional', 'opcional'), text: l('SVG charts as one web component.', 'Gráficos SVG num web component.') },
  { name: '@tupik/ui-icons', href: '/ui/docs/icons/', size: l('optional', 'opcional'), text: l('Stroke icons as a sprite or single files.', 'Ícones de traço em sprite ou arquivos soltos.') },
  { name: '@tupik/ui-blocks', href: '/ui/docs/blocks/', size: l('optional', 'opcional'), text: l('Sections and full page templates in HTML.', 'Seções e páginas completas em HTML.') },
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
  lead: l('Read the docs once, or point your agent at llms.txt and let it read for you.', 'Leia a doc uma vez, ou aponte seu agente para o llms.txt e deixe ele ler por você.'),
  primary: l('Read the docs', 'Ler a documentação'),
  secondary: l('Open llms.txt', 'Abrir llms.txt'),
} as const;
