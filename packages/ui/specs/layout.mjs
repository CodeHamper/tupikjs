import { STATIC, l, na } from './helpers.mjs';

const doc = 'layout';

export default [
  {
    id: 'container', doc, base: ['.container'], sizes: ['container-narrow', 'container-wide'],
    name: l('Container', 'Container'),
    description: l(
      'Centers the content at a reading width with fluid side padding. `container-narrow` and `container-wide` change the maximum width.',
      'Centraliza o conteúdo numa largura de leitura com respiro lateral fluido. `container-narrow` e `container-wide` mudam a largura máxima.',
    ),
    a11y: STATIC,
    do: [l('Put one `.container` inside each `.section` so every band of the page lines up.', 'Coloque um `.container` dentro de cada `.section` para todas as faixas da página alinharem.')],
    dont: [l('Do not nest containers or set the page width with `max-w-*` utilities.', 'Não aninhe containers nem defina a largura da página com utilitários `max-w-*`.')],
  },
  {
    id: 'section', doc, base: ['.section'], sizes: ['section-sm', 'section-lg'], variants: ['section-muted', 'section-inverse'],
    name: l('Section', 'Seção'),
    description: l(
      'A band of the page with consistent vertical rhythm. `section-muted` and `section-inverse` change the surface; inside an inverse section the text and border tokens follow the dark background.',
      'Uma faixa da página com ritmo vertical consistente. `section-muted` e `section-inverse` mudam a superfície; dentro de uma seção invertida os tokens de texto e borda acompanham o fundo escuro.',
    ),
    a11y: STATIC,
    do: [l('Use it on `<section>` or `<header>` elements and give each one a heading.', 'Use em elementos `<section>` ou `<header>` e dê um título a cada um.')],
    dont: [l('Do not add vertical padding utilities on top of it; pick `section-sm` or `section-lg`.', 'Não some utilitários de padding vertical; escolha `section-sm` ou `section-lg`.')],
  },
  {
    id: 'stack', doc, base: ['.stack'], sizes: ['stack-xs', 'stack-sm', 'stack-lg', 'stack-xl'],
    name: l('Stack', 'Pilha'),
    description: l('Vertical flow with one gap between children, set by the size modifier or by `--gap`.', 'Fluxo vertical com um só espaço entre os filhos, definido pelo modificador de tamanho ou por `--gap`.'),
    a11y: STATIC,
    do: [l('Use it for any vertical sequence: form fields, card content, page blocks.', 'Use em qualquer sequência vertical: campos de formulário, conteúdo de cartão, blocos da página.')],
    dont: [l('Do not space siblings with `mt-*` on each child when a stack does it once.', 'Não separe irmãos com `mt-*` em cada filho quando uma pilha resolve de uma vez.')],
  },
  {
    id: 'cluster', doc, base: ['.cluster'], modifiers: ['cluster-between', 'cluster-end'],
    name: l('Cluster', 'Fileira'),
    description: l('A row that wraps: buttons, tags, metadata. `cluster-between` pushes the ends apart and `cluster-end` aligns to the end.', 'Uma fileira que quebra linha: botões, tags, metadados. `cluster-between` afasta as pontas e `cluster-end` alinha no fim.'),
    a11y: STATIC,
    do: [l('Use it for groups of actions and inline metadata that must wrap on narrow screens.', 'Use em grupos de ações e metadados em linha que precisam quebrar em telas estreitas.')],
    dont: [l('Do not use it as a page grid; columns of content are `.grid-auto` or `.split`.', 'Não use como grade de página; colunas de conteúdo são `.grid-auto` ou `.split`.')],
  },
  {
    id: 'grid-auto', doc, base: ['.grid-auto'], sizes: ['grid-auto-sm', 'grid-auto-lg'],
    name: l('Auto grid', 'Grade automática'),
    description: l('As many equal columns as fit, each at least `--min` wide. No breakpoints to write.', 'Quantas colunas iguais couberem, cada uma com pelo menos `--min` de largura. Sem breakpoints para escrever.'),
    a11y: STATIC,
    do: [l('Use it for lists of cards of the same kind; adjust the minimum with `grid-auto-sm`, `grid-auto-lg` or `--min`.', 'Use em listas de cartões do mesmo tipo; ajuste o mínimo com `grid-auto-sm`, `grid-auto-lg` ou `--min`.')],
    dont: [l('Do not use it when the columns have different roles (text and image): that is `.split`.', 'Não use quando as colunas têm papéis diferentes (texto e imagem): isso é `.split`.')],
  },
  {
    id: 'split', doc, base: ['.split'], modifiers: ['split-wide-left', 'split-wide-right', 'split-sidebar'],
    name: l('Split', 'Divisão'),
    description: l('Two columns from the `md` breakpoint up, stacked below it. The modifiers change the proportion.', 'Duas colunas a partir do breakpoint `md`, empilhadas abaixo dele. Os modificadores mudam a proporção.'),
    a11y: na(
      'Not applicable beyond source order: the columns are read and focused in the order they appear in the HTML, on every screen width.',
      'Não se aplica além da ordem do código: as colunas são lidas e focadas na ordem em que aparecem no HTML, em qualquer largura.',
    ),
    do: [l('Write the most important column first in the HTML: it comes first on phones.', 'Escreva a coluna mais importante primeiro no HTML: ela vem primeiro no celular.')],
    dont: [l('Do not use it for more than two columns.', 'Não use para mais de duas colunas.')],
  },
  {
    id: 'with-sidebar', doc, base: ['.with-sidebar'],
    name: l('Content with sidebar', 'Conteúdo com barra lateral'),
    description: l('A fixed side column (`--sidebar`) next to the content from the `lg` breakpoint up; below it the two stack.', 'Uma coluna lateral fixa (`--sidebar`) ao lado do conteúdo a partir do breakpoint `lg`; abaixo dele as duas empilham.'),
    a11y: STATIC,
    do: [l('Use it for docs and settings pages with a local navigation column.', 'Use em páginas de documentação e de configurações com uma coluna de navegação local.')],
    dont: [l('Do not use it for the application frame; that is `.app-shell`.', 'Não use para a moldura do aplicativo; isso é `.app-shell`.')],
  },
  {
    id: 'center', doc, base: ['.center'],
    name: l('Center', 'Centro'),
    description: l('Centers its content on both axes.', 'Centraliza o conteúdo nos dois eixos.'),
    a11y: STATIC,
    do: [l('Use it for a single centered block, such as an icon or an empty state.', 'Use para um único bloco centralizado, como um ícone ou um estado vazio.')],
    dont: [l('Do not center long text with it; paragraphs read better left aligned.', 'Não centralize texto longo com ela; parágrafos leem melhor alinhados à esquerda.')],
  },
  {
    id: 'cover', doc, base: ['.cover'],
    name: l('Cover', 'Tela cheia'),
    description: l('A full-height area with centered content: sign-in, 404, page-level empty states.', 'Uma área de altura total com conteúdo centralizado: login, 404, estados vazios de página.'),
    a11y: STATIC,
    do: [l('Use it once per page, as the outer wrapper of a focused screen.', 'Use uma vez por página, como invólucro de uma tela focada.')],
    dont: [l('Do not put it inside a card or a section that already has a height.', 'Não coloque dentro de um cartão ou de uma seção que já tem altura.')],
  },
  {
    id: 'sticky-top', doc, base: ['.sticky-top'],
    name: l('Sticky top', 'Fixo no topo'),
    description: l('Keeps an element at the top of its scrolling area: filters, table header, action bar.', 'Mantém um elemento no topo da área de rolagem: filtros, cabeçalho de tabela, barra de ações.'),
    a11y: na(
      'Not applicable as a role, with one caution: a sticky bar covers content under it, so keep it short enough that focused elements are not hidden behind it.',
      'Não se aplica como papel, com um cuidado: uma barra fixa cobre o conteúdo embaixo dela, então mantenha-a baixa para não esconder elementos em foco.',
    ),
    do: [l('Use it for one bar per scrolling area.', 'Use em uma barra por área de rolagem.')],
    dont: [l('Do not stack several sticky elements; they pile up and eat the screen.', 'Não empilhe vários elementos fixos; eles se acumulam e tomam a tela.')],
  },
  {
    id: 'frame', doc, base: ['.frame'],
    name: l('Frame', 'Moldura'),
    description: l('A box with a fixed aspect ratio (`--ratio`) that crops the image, video or iframe inside it.', 'Uma caixa com proporção fixa (`--ratio`) que recorta a imagem, o vídeo ou o iframe dentro dela.'),
    a11y: na(
      'Not applicable to the box itself. The media inside keeps its own requirements: `alt` on images, a `title` on iframes.',
      'Não se aplica à caixa em si. A mídia dentro mantém as suas exigências: `alt` nas imagens, `title` nos iframes.',
    ),
    do: [l('Use it to reserve the space of media before it loads.', 'Use para reservar o espaço da mídia antes de carregar.')],
    dont: [l('Do not put text inside it: content that does not fit is cropped.', 'Não coloque texto dentro: o conteúdo que não cabe é cortado.')],
  },
  {
    id: 'reel', doc, base: ['.reel'],
    name: l('Reel', 'Carrossel'),
    description: l('A horizontal scrolling row with scroll snap, without JavaScript.', 'Uma fileira com rolagem horizontal e snap, sem JavaScript.'),
    a11y: [
      l('The row scrolls natively, so keyboard users reach the items by tabbing to the focusable content inside each one.', 'A fileira rola de forma nativa; quem usa teclado chega aos itens pelo Tab, no conteúdo focável de cada um.'),
      l('When the items have nothing focusable, add `tabindex="0"`, a `role="region"` and an `aria-label` to the reel so it can be scrolled with the arrow keys.', 'Quando os itens não têm nada focável, coloque `tabindex="0"`, `role="region"` e `aria-label` no carrossel para ele rolar com as setas.'),
    ],
    do: [l('Let part of the next item show, so people see there is more to scroll.', 'Deixe aparecer parte do próximo item, para a pessoa ver que há mais para rolar.')],
    dont: [l('Do not hide content that people must read in a reel; it is easy to miss.', 'Não esconda num carrossel conteúdo que a pessoa precisa ler; é fácil não ver.')],
  },
];
