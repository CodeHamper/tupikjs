import { l } from '../../i18n';
import type { UiDocPage } from '../types';
import { tupikConfig } from '../shared';

/** Tokens semânticos mais usados: a classe, o token e o papel (en/pt). Os demais ficam na lista do fim. */
const TOKEN_ROWS = [
  { cls: 'bg-canvas', token: 'canvas', en: 'Page background', pt: 'Fundo da página' },
  { cls: 'bg-surface', token: 'surface', en: 'Cards, modals, fields', pt: 'Cartões, modais, campos' },
  { cls: 'bg-surface-2` / `-3', token: 'surface-2', en: 'Subtle fills, striped rows, sections', pt: 'Fundos sutis, linhas alternadas, seções' },
  { cls: 'text-fg', token: 'fg', en: 'Main text', pt: 'Texto principal' },
  { cls: 'text-muted', token: 'fg-muted', en: 'Secondary text (AA contrast)', pt: 'Texto secundário (contraste AA)' },
  { cls: 'text-subtle', token: 'fg-subtle', en: 'Metadata, captions, placeholders', pt: 'Metadados, legendas, placeholders' },
  { cls: 'border-subtle` / `border-strong', token: 'border', en: 'Dividers and field outlines', pt: 'Divisões e contornos de campo' },
  { cls: 'bg-primary`, `text-primary', token: 'primary', en: 'Main action, links', pt: 'Ação principal, links' },
  { cls: 'bg-primary-soft', token: 'primary-soft', en: 'Light highlight background', pt: 'Fundo de destaque leve' },
  { cls: 'text-on-primary', token: 'on-primary', en: 'Text on the primary color', pt: 'Texto sobre o primário' },
  { cls: 'bg-inverse`, `text-on-inverse', token: 'inverse', en: 'Maximum contrast blocks', pt: 'Blocos de contraste máximo' },
  { cls: 'text-success`, `bg-success-soft`... ', token: 'success', en: 'Status (also warning, danger, info)', pt: 'Status (também warning, danger, info)' },
] as const;

/** Cada linha vira uma linha da tabela, nos dois idiomas. */
const tokenTable = (pt: boolean): string =>
  [
    `| ${pt ? 'Classe' : 'Class'} | Token | ${pt ? 'Papel' : 'Role'} |`,
    '| --- | --- | --- |',
    ...TOKEN_ROWS.map((row) => `| \`${row.cls}\` | \`--tk-${row.token}\` | ${pt ? row.pt : row.en} |`),
  ].join('\n');

const allThemeTokens = Object.keys(tupikConfig.themes.light)
  .map((name) => `\`--tk-${name}\``)
  .join(', ');

const { steps, palettes } = tupikConfig.colors;

/** Amostras de cada paleta: uma linha por cor, com os 11 degraus. */
const swatchesHtml = `<div class="stack stack-lg mt-6">${Object.keys(palettes)
  .map(
    (name) =>
      `<div class="stack stack-sm"><p class="text-sm font-semibold">${name}</p><div class="swatches">${steps
        .map((step) => `<span class="swatch"><i style="background: var(--tk-${name}-${step})"></i>${step}</span>`)
        .join('')}</div></div>`,
  )
  .join('')}</div>`;

const swatchesMarkdown = [
  `Palettes: ${Object.keys(palettes).join(', ')}. Steps: ${steps.join(', ')}.`,
  'Classes: `text-{palette}-{step}`, `bg-{palette}-{step}`, `border-{palette}-{step}` (with `hover:` on text and background). Variable: `var(--tk-{palette}-{step})`.',
].join('\n\n');

const page: UiDocPage = {
  slug: 'colors',
  group: 'foundations',
  order: 1,
  title: l('Colors', 'Cores'),
  description: l(
    'Seven OKLCH palettes and a set of semantic tokens that make light and dark themes work on their own.',
    'Sete paletas em OKLCH e um conjunto de tokens semânticos que fazem o tema claro e o escuro funcionarem sozinhos.',
  ),
  sections: [
    {
      id: 'palettes',
      title: l('Palettes', 'Paletas'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Each palette has 11 steps (50 to 950) with the same lightness across palettes: \`brand-600\` and \`danger-600\` have the same visual weight. That keeps combinations predictable and contrast stable when the brand changes.

            - \`neutral\`: slightly tinted grays. Text, borders, backgrounds.
            - \`brand\`: the brand color (default: the Tupik signal blue). Actions, links, focus.
            - \`accent\`: a supporting color (default: amber). Occasional highlights, stars, gradients.
            - \`success\`, \`warning\`, \`danger\`, \`info\`: for status only.
            `,
            `
            Cada paleta tem 11 degraus (50 a 950) com a mesma luminosidade entre paletas: \`brand-600\` e \`danger-600\` têm o mesmo peso visual. Isso deixa combinações previsíveis e o contraste estável quando a marca muda.

            - \`neutral\`: cinzas levemente tingidos. Texto, bordas, fundos.
            - \`brand\`: a cor da marca (padrão: azul sinal do Tupik). Ações, links, foco.
            - \`accent\`: cor de apoio (padrão: âmbar). Destaques pontuais, estrelas, gradientes.
            - \`success\`, \`warning\`, \`danger\`, \`info\`: só para status.
            `,
          ),
        },
        {
          kind: 'html',
          html: l(swatchesHtml, swatchesHtml),
          markdown: l(swatchesMarkdown, swatchesMarkdown),
        },
      ],
    },
    {
      id: 'semantic-tokens',
      title: l('Semantic tokens', 'Tokens semânticos'),
      blocks: [
        {
          kind: 'md',
          text: l(
            [
              'Use these instead of the palette whenever the color has a role. They change in the dark theme and inside inverted areas.',
              '',
              tokenTable(false),
              '',
              `All theme tokens: ${allThemeTokens}.`,
            ].join('\n'),
            [
              'Use estes em vez da paleta sempre que a cor tiver um papel. Eles mudam no tema escuro e dentro de áreas invertidas.',
              '',
              tokenTable(true),
              '',
              `Todos os tokens do tema: ${allThemeTokens}.`,
            ].join('\n'),
          ),
        },
      ],
    },
    {
      id: 'surfaces',
      title: l('Layered surfaces', 'Superfícies em camadas'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Depth comes from three background tones, plus a 1px border and a light shadow, not from strong colors.',
            'A profundidade vem de três tons de fundo mais borda e sombra leves, não de cores fortes.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="bg-canvas p-6 rounded-xl border">
  <p class="text-xs text-subtle mb-3">bg-canvas: the page</p>
  <div class="card"><div class="card-body stack">
    <p class="text-xs text-subtle">bg-surface: the card</p>
    <div class="bg-surface-2 rounded-lg p-4 text-sm text-muted">bg-surface-2: a block inside the card</div>
  </div></div>
</div>`,
            `
<div class="bg-canvas p-6 rounded-xl border">
  <p class="text-xs text-subtle mb-3">bg-canvas: a página</p>
  <div class="card"><div class="card-body stack">
    <p class="text-xs text-subtle">bg-surface: o cartão</p>
    <div class="bg-surface-2 rounded-lg p-4 text-sm text-muted">bg-surface-2: um bloco dentro do cartão</div>
  </div></div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'status',
      title: l('Status colors', 'Cores de status'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Status always comes with text or an icon, never with color alone.',
            'Status sempre aparece com texto ou ícone junto, nunca só como cor.',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<span class="badge badge-success badge-dot">Paid</span>
<span class="badge badge-warning badge-dot">Due today</span>
<span class="badge badge-danger badge-dot">Overdue</span>
<span class="badge badge-info badge-dot">Scheduled</span>
<span class="badge badge-dot">Draft</span>`,
            `
<span class="badge badge-success badge-dot">Pago</span>
<span class="badge badge-warning badge-dot">Vence hoje</span>
<span class="badge badge-danger badge-dot">Atrasado</span>
<span class="badge badge-info badge-dot">Agendado</span>
<span class="badge badge-dot">Rascunho</span>`,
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
            - Color budget per screen: neutrals + **one** brand color + status. The accent (\`accent\`) appears in one or two places at most.
            - The brand is for what gets clicked or what matters. If everything is blue, nothing stands out.
            - Long text is never \`text-subtle\`; use \`text-muted\` at least.
            - Never write hex, rgb or hsl in the HTML. Need another tone? Change the token (see Customize).
            - A gradient only on one element per page (hero or closing call to action), and only with the brand's own colors.
            `,
            `
            - Orçamento de cor por tela: neutros + **uma** cor de marca + status. A cor de destaque (\`accent\`) aparece em no máximo um ou dois pontos.
            - A marca é para o que se clica ou o que importa. Se tudo é azul, nada se destaca.
            - Texto longo nunca em \`text-subtle\`; use \`text-muted\` no mínimo.
            - Nunca escreva hex, rgb ou hsl no HTML. Precisa de outro tom? Mude o token (veja Personalizar).
            - Gradiente só em um elemento por página (herói ou chamada final), e com cores da própria marca.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
