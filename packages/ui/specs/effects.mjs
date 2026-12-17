import { DECORATIVE, l } from './helpers.mjs';

const doc = 'effects';

export default [
  {
    id: 'surface-glass', doc, base: ['.surface-glass'],
    name: l('Glass surface', 'Superfície de vidro'),
    description: l('A translucent surface with background blur, for use over an image, a hero or a floating bar.', 'Uma superfície translúcida com desfoque do fundo, para usar sobre imagem, herói ou barra flutuante.'),
    a11y: DECORATIVE,
    do: [l('Check the text contrast against the busiest part of what is behind it.', 'Confira o contraste do texto contra a parte mais carregada do que está atrás.')],
    dont: [l('Do not use it on a plain background; there is nothing to blur.', 'Não use sobre fundo liso; não há o que desfocar.')],
  },
  {
    id: 'border-gradient', doc, base: ['.border-gradient'],
    name: l('Gradient border', 'Borda com gradiente'),
    description: l('A border painted with a gradient while the inside keeps the surface color: `<div class="card border-gradient">`.', 'Uma borda pintada com gradiente enquanto o interior mantém a cor da superfície: `<div class="card border-gradient">`.'),
    a11y: DECORATIVE,
    do: [l('Use it on one element of a group, to mark the featured one.', 'Use em um elemento do grupo, para marcar o destaque.')],
    dont: [l('Do not combine it with `border-beam` on the same element.', 'Não combine com `border-beam` no mesmo elemento.')],
  },
  {
    id: 'border-beam', doc, base: ['.border-beam'],
    name: l('Border beam', 'Feixe na borda'),
    description: l('A beam of light that travels around the border, to highlight a plan or a new item.', 'Um feixe de luz que percorre a borda, para destacar um plano ou um item novo.'),
    a11y: [l('It moves continuously; the animation stops under `prefers-reduced-motion`.', 'Ele se move sem parar; a animação para com `prefers-reduced-motion`.')],
    do: [l('Use at most one per area.', 'Use no máximo um por área.')],
    dont: [l('Do not use it on elements people read for long; movement at the edge distracts.', 'Não use em elementos que a pessoa lê por muito tempo; movimento na borda distrai.')],
  },
  {
    id: 'background', doc, base: ['.bg-grid', '.bg-dots', '.bg-mesh', '.bg-noise'],
    name: l('Decorative backgrounds', 'Fundos decorativos'),
    description: l('Section backgrounds: a grid, dots, a color mesh and a fine grain. The grid and the dots fade towards the edges.', 'Fundos de seção: grade, pontos, malha de cor e grão fino. A grade e os pontos somem em direção às bordas.'),
    a11y: DECORATIVE,
    do: [l('Apply one background per section.', 'Aplique um fundo por seção.')],
    dont: [l('Do not put long text over `bg-mesh` without checking the contrast.', 'Não coloque texto longo sobre `bg-mesh` sem conferir o contraste.')],
  },
  {
    id: 'glow', doc, base: ['.glow'],
    name: l('Glow', 'Halo'),
    description: l('A soft halo of color behind the content.', 'Um halo suave de cor atrás do conteúdo.'),
    a11y: DECORATIVE,
    do: [l('Use it behind a hero or a product image.', 'Use atrás de um herói ou de uma imagem do produto.')],
    dont: [l('Do not stack several glows in the same view.', 'Não empilhe vários halos na mesma tela.')],
  },
  {
    id: 'segmented', doc, base: ['.segmented'],
    name: l('Segmented control', 'Controle segmentado'),
    description: l('A single choice shown as pills, built from native radio inputs inside labels. No JavaScript.', 'Uma escolha única em pílulas, feita de inputs de rádio nativos dentro de rótulos. Sem JavaScript.'),
    a11y: [
      l('It is a native radio group: write `role="radiogroup"` and an `aria-label` on the wrapper; arrow keys change the choice.', 'É um grupo de rádios nativo: escreva `role="radiogroup"` e `aria-label` no invólucro; as setas mudam a escolha.'),
      l('The pill of the focused option shows a focus ring.', 'A pílula da opção em foco mostra anel de foco.'),
    ],
    do: [l('Use it for two to four options of the same kind (monthly, yearly).', 'Use para duas a quatro opções do mesmo tipo (mensal, anual).')],
    dont: [l('Do not use it to switch panels of content; that is `tabs-pills`.', 'Não use para trocar painéis de conteúdo; isso é `tabs-pills`.')],
  },
  {
    id: 'divider-label', doc, base: ['.divider-label'],
    name: l('Labeled divider', 'Divisor com texto'),
    description: l('A line with a word in the middle, such as "or" between two sign-in options.', 'Uma linha com uma palavra no meio, como "ou" entre duas opções de login.'),
    a11y: DECORATIVE,
    do: [l('Keep the word short.', 'Mantenha a palavra curta.')],
    dont: [l('Do not use it as a section heading.', 'Não use como título de seção.')],
  },
  {
    id: 'text-shimmer', doc, base: ['.text-shimmer'],
    name: l('Text shimmer', 'Texto com brilho'),
    description: l('A slow shine that travels across the letters, for one highlight in a hero.', 'Um brilho lento que percorre as letras, para um destaque no herói.'),
    a11y: [l('The text stays real text. Under `prefers-reduced-motion` the effect is removed and the text takes the normal color.', 'O texto continua sendo texto real. Com `prefers-reduced-motion` o efeito é removido e o texto fica na cor normal.')],
    do: [l('Use it on a few words.', 'Use em poucas palavras.')],
    dont: [l('Do not use it on paragraphs or on more than one element per view.', 'Não use em parágrafos nem em mais de um elemento por tela.')],
  },
];
