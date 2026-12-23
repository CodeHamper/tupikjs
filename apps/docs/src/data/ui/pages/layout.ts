import { l } from '../../i18n';
import type { UiDocPage } from '../types';

/** Caixa de exemplo para as prévias de layout. */
const box = (text: string): string =>
  `<div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm text-center">${text}</div>`;

/** Primitivas menores, em tabela: a classe e o uso, nos dois idiomas. */
const OTHER_PRIMITIVES = [
  { cls: 'with-sidebar', en: 'Sidebar of 15rem plus content from 1024px (`--sidebar`)', pt: 'Barra lateral de 15rem e conteúdo a partir de 1024px (`--sidebar`)' },
  { cls: 'center', en: 'Centers a child on both axes', pt: 'Centraliza um filho nos dois eixos' },
  { cls: 'cover', en: 'Full-screen centered: login, 404, confirmation', pt: 'Tela cheia centralizada: login, 404, confirmação' },
  { cls: 'sticky-top', en: 'Sticks to the top when scrolling (`--top`)', pt: 'Gruda no topo ao rolar (`--top`)' },
  { cls: 'frame', en: 'Media with a fixed ratio (`--ratio`); the image covers the box', pt: 'Mídia com proporção fixa (`--ratio`); a imagem preenche o espaço' },
  { cls: 'reel', en: 'Horizontal carousel with snap, no JS (`--item`)', pt: 'Carrossel horizontal com encaixe, sem JS (`--item`)' },
] as const;

const otherPrimitivesTable = (pt: boolean): string =>
  [
    `| ${pt ? 'Classe' : 'Class'} | ${pt ? 'Para quê' : 'Use'} |`,
    '| --- | --- |',
    ...OTHER_PRIMITIVES.map((row) => `| \`${row.cls}\` | ${pt ? row.pt : row.en} |`),
  ].join('\n');

const page: UiDocPage = {
  slug: 'layout',
  group: 'foundations',
  order: 4,
  title: l('Layout', 'Layout'),
  description: l(
    'Primitives that solve most screens without thinking about grids: container, section, stack, cluster, grid-auto and split.',
    'Primitivas que resolvem a maioria das telas sem pensar em grid: container, section, stack, cluster, grid-auto e split.',
  ),
  sections: [
    {
      id: 'container-section',
      title: l('container and section', 'container e section'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`container\` centers the content with a maximum width of 72rem and fluid side padding. Variants: \`container-narrow\` (48rem, text and forms) and \`container-wide\` (84rem, dashboards).

            \`section\` sets the vertical rhythm between the blocks of a page (56 to 104px, fluid). Variants: \`section-sm\`, \`section-lg\`, \`section-muted\` (subtle background) and \`section-inverse\` (dark background).

            \`\`\`html
            <section class="section section-muted">
              <div class="container">…</div>
            </section>
            \`\`\`
            `,
            `
            \`container\` centraliza com largura máxima de 72rem e respiro lateral fluido. Variações: \`container-narrow\` (48rem, texto e formulário) e \`container-wide\` (84rem, painéis).

            \`section\` dá o ritmo vertical entre blocos da página (56 a 104px, fluido). Variações: \`section-sm\`, \`section-lg\`, \`section-muted\` (fundo sutil) e \`section-inverse\` (fundo escuro).

            \`\`\`html
            <section class="section section-muted">
              <div class="container">…</div>
            </section>
            \`\`\`
            `,
          ),
        },
      ],
    },
    {
      id: 'stack',
      title: l('stack: vertical pile', 'stack: pilha vertical'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Children one below the other with equal space. `stack-xs`, `stack-sm`, `stack-lg`, `stack-xl` or `style="--gap: 2rem"`.',
            'Filhos um embaixo do outro com espaço igual. `stack-xs`, `stack-sm`, `stack-lg`, `stack-xl` ou `style="--gap: 2rem"`.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stack">
  ${box('Title')}
  ${box('Paragraph')}
  ${box('Actions')}
</div>`,
            `
<div class="stack">
  ${box('Título')}
  ${box('Parágrafo')}
  ${box('Ações')}
</div>`,
          ),
        },
      ],
    },
    {
      id: 'cluster',
      title: l('cluster: wrapping row', 'cluster: fileira que quebra'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Items side by side that wrap onto the next line when they do not fit. Buttons, tags, metadata. `cluster-between` spreads them apart; `cluster-end` aligns them to the right.',
            'Itens lado a lado que descem para a linha de baixo quando não cabem. Botões, tags, metadados. `cluster-between` espalha os itens; `cluster-end` os alinha à direita.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="cluster">
  <span class="badge">Pix</span><span class="badge">Boleto</span><span class="badge">Card</span>
  <button class="btn btn-sm">Filter</button>
</div>`,
            `
<div class="cluster">
  <span class="badge">Pix</span><span class="badge">Boleto</span><span class="badge">Cartão</span>
  <button class="btn btn-sm">Filtrar</button>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'grid-auto',
      title: l('grid-auto: automatic columns', 'grid-auto: colunas automáticas'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'As many columns as fit, with a minimum width of `--min` (default 16rem). No breakpoint needed: on a phone it becomes one column by itself. `grid-auto-sm` (11rem) and `grid-auto-lg` (20rem).',
            'Quantas colunas couberem, com largura mínima de `--min` (padrão 16rem). Não precisa de ponto de quebra: no celular vira uma coluna sozinho. `grid-auto-sm` (11rem) e `grid-auto-lg` (20rem).',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid-auto" style="--min: 10rem">
  ${box('Feature 1')}
  ${box('Feature 2')}
  ${box('Feature 3')}
  ${box('Feature 4')}
</div>`,
            `
<div class="grid-auto" style="--min: 10rem">
  ${box('Recurso 1')}
  ${box('Recurso 2')}
  ${box('Recurso 3')}
  ${box('Recurso 4')}
</div>`,
          ),
        },
      ],
    },
    {
      id: 'split',
      title: l('split: two columns', 'split: duas colunas'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Text next to an image, a form next to a summary. One column on a phone, two from 768px. `split-wide-left`, `split-wide-right`, `split-sidebar` (content plus 20rem) or `style="--split: 2fr 1fr"`.',
            'Texto ao lado de imagem, formulário ao lado de resumo. Uma coluna no celular, duas a partir de 768px. `split-wide-left`, `split-wide-right`, `split-sidebar` (conteúdo + 20rem) ou `style="--split: 2fr 1fr"`.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="split">
  ${box('Text and call to action')}
  ${box('Image or preview')}
</div>`,
            `
<div class="split">
  ${box('Texto e chamada')}
  ${box('Imagem ou prévia')}
</div>`,
          ),
        },
      ],
    },
    {
      id: 'other-primitives',
      title: l('Other primitives', 'Outras primitivas'),
      blocks: [
        {
          kind: 'md',
          text: l(otherPrimitivesTable(false), otherPrimitivesTable(true)),
        },
      ],
    },
    {
      id: 'utility-grid',
      title: l('When to use a grid with utilities', 'Quando usar grid com utilitários'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'When the number of columns matters (dashboards, prices, footers), use responsive utilities. Mobile first: the class without a prefix applies to all sizes, `md:` from 768px, `lg:` from 1024px.',
            'Quando o número de colunas importa (painéis, preços, rodapé), use utilitários responsivos. Mobile primeiro: a classe sem prefixo vale para todos os tamanhos; `md:` a partir de 768px e `lg:` a partir de 1024px.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
  ${box('1')}
  ${box('2')}
  ${box('3')}
  ${box('4')}
</div>`,
            `
<div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
  ${box('1')}
  ${box('2')}
  ${box('3')}
  ${box('4')}
</div>`,
          ),
        },
      ],
    },
    {
      id: 'rules',
      title: l('Rules', 'Regras'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - Every page: \`section\` > \`container\` > content. Do not invent widths.
            - Running text never fills the full width of a wide container: use \`max-w-prose\`, \`container-narrow\` or \`split\`.
            - Align left by default. Center only short heroes, section headers and closing calls to action.
            - Mobile first: write for one column, then add \`md:\` and \`lg:\`. Test at 375px.
            - Prefer \`grid-auto\` to \`grid-cols-*\` for lists of cards with equal size.
            `,
            `
            - Toda página: \`section\` > \`container\` > conteúdo. Não invente larguras.
            - Texto corrido nunca ocupa a largura toda de um container largo: use \`max-w-prose\`, \`container-narrow\` ou \`split\`.
            - Alinhe à esquerda por padrão. Centralize só herói curto, cabeçalhos de seção e chamadas finais.
            - Mobile primeiro: escreva para uma coluna e adicione \`md:\` e \`lg:\`. Teste em 375px.
            - Prefira \`grid-auto\` a \`grid-cols-*\` para listas de cartões de tamanho igual.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
