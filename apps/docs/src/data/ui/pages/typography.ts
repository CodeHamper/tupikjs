import { l } from '../../i18n';
import type { UiDocPage } from '../types';
import { tupikConfig } from '../shared';

const { fontSizes } = tupikConfig;

/** Uma linha por degrau da escala, com um texto de exemplo em cada idioma. */
const scaleHtml = (sample: string): string =>
  `<div class="mt-4">${Object.entries(fontSizes)
    .map(([name, [size]]) => `<div class="scale-row"><code>text-${name}</code><span class="text-${name} truncate">${sample} (${size})</span></div>`)
    .join('')}</div>`;

const scaleMarkdown = (pt: boolean): string =>
  [
    `| ${pt ? 'Classe' : 'Class'} | ${pt ? 'Tamanho' : 'Size'} | ${pt ? 'Altura de linha' : 'Line height'} |`,
    '| --- | --- | --- |',
    ...Object.entries(fontSizes).map(([name, [size, lineHeight]]) => `| \`text-${name}\` | ${size} | ${lineHeight} |`),
  ].join('\n');

const page: UiDocPage = {
  slug: 'typography',
  group: 'foundations',
  order: 2,
  title: l('Typography', 'Tipografia'),
  description: l(
    'A type scale, fluid titles and the pairings that create hierarchy without effort.',
    'Escala de tamanhos, títulos fluidos e combinações que criam hierarquia sem esforço.',
  ),
  sections: [
    {
      id: 'hierarchy',
      title: l('Ready-made hierarchy', 'Hierarquia pronta'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Four classes cover almost every page title. They already bring fluid size, weight, line height and letter spacing.',
            'Quatro classes cobrem quase todo título de página. Elas já trazem tamanho fluido, peso, entrelinha e espaçamento de letra ajustados.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stack">
  <span class="eyebrow">eyebrow: the topic</span>
  <p class="display">display: hero</p>
  <p class="headline">headline: section title</p>
  <p class="title">title: block title</p>
  <p class="lead">lead: the opening paragraph, larger and in a secondary tone.</p>
  <p>Regular body text, at 16px with a 1.6 line height.</p>
</div>`,
            `
<div class="stack">
  <span class="eyebrow">eyebrow: o assunto</span>
  <p class="display">display: herói</p>
  <p class="headline">headline: título de seção</p>
  <p class="title">title: título de bloco</p>
  <p class="lead">lead: o parágrafo de abertura, maior e em tom secundário.</p>
  <p>Texto normal do corpo, em 16px com entrelinha 1.6.</p>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'scale',
      title: l('Scale', 'Escala'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Each `text-*` sets the size and the line height together. All of them have a responsive version (`md:text-4xl`).',
            'Cada `text-*` define tamanho e altura de linha juntos. Todos têm versão responsiva (`md:text-4xl`).',
          ),
        },
        {
          kind: 'html',
          html: l(scaleHtml('Payment received'), scaleHtml('Cobrança recebida')),
          markdown: l(scaleMarkdown(false), scaleMarkdown(true)),
        },
      ],
    },
    {
      id: 'weight-spacing',
      title: l('Weight, line height and spacing', 'Peso, entrelinha e espaçamento'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            | Group | Classes |
            | --- | --- |
            | Weight | \`font-light\`, \`font-normal\`, \`font-medium\`, \`font-semibold\`, \`font-bold\`, \`font-extrabold\`, \`font-black\` |
            | Line height | \`leading-none\`, \`leading-tight\`, \`leading-snug\`, \`leading-normal\`, \`leading-relaxed\`, \`leading-loose\` |
            | Letter spacing | \`tracking-tighter\`, \`tracking-tight\`, \`tracking-normal\`, \`tracking-wide\`, \`tracking-wider\`, \`tracking-widest\` |
            | Family | \`font-sans\`, \`font-display\`, \`font-serif\`, \`font-mono\` |
            | Wrapping | \`truncate\`, \`line-clamp-1\` to \`line-clamp-4\`, \`text-balance\`, \`text-pretty\`, \`break-words\`, \`whitespace-nowrap\` |
            | Numbers | \`tabular-nums\` (aligned columns of values) |
            `,
            `
            | Grupo | Classes |
            | --- | --- |
            | Peso | \`font-light\`, \`font-normal\`, \`font-medium\`, \`font-semibold\`, \`font-bold\`, \`font-extrabold\`, \`font-black\` |
            | Entrelinha | \`leading-none\`, \`leading-tight\`, \`leading-snug\`, \`leading-normal\`, \`leading-relaxed\`, \`leading-loose\` |
            | Letra | \`tracking-tighter\`, \`tracking-tight\`, \`tracking-normal\`, \`tracking-wide\`, \`tracking-wider\`, \`tracking-widest\` |
            | Família | \`font-sans\`, \`font-display\`, \`font-serif\`, \`font-mono\` |
            | Quebra | \`truncate\`, \`line-clamp-1\` a \`line-clamp-4\`, \`text-balance\`, \`text-pretty\`, \`break-words\`, \`whitespace-nowrap\` |
            | Números | \`tabular-nums\` (colunas de valores alinhadas) |
            `,
          ),
        },
      ],
    },
    {
      id: 'pairings',
      title: l('Pairings that work', 'Combinações que funcionam'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - **Large title**: the bigger it is, the tighter it gets. \`text-5xl font-bold tracking-tight leading-tight\` (or just \`headline\`).
            - **Small label in capitals**: \`text-xs font-semibold uppercase tracking-wider text-subtle\`. Use it sparingly.
            - **Highlight number**: \`text-3xl font-semibold tabular-nums tracking-tight\` (or the \`stat-value\` component).
            - **Secondary text**: \`text-sm text-muted\`. Metadata: \`text-xs text-subtle\`.
            `,
            `
            - **Título grande**: quanto maior, mais apertado. \`text-5xl font-bold tracking-tight leading-tight\` (ou só \`headline\`).
            - **Rótulo pequeno em caixa alta**: \`text-xs font-semibold uppercase tracking-wider text-subtle\`. Use com moderação.
            - **Número de destaque**: \`text-3xl font-semibold tabular-nums tracking-tight\` (ou o componente \`stat-value\`).
            - **Texto secundário**: \`text-sm text-muted\`. Metadado: \`text-xs text-subtle\`.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="card"><div class="card-body stack stack-sm">
  <p class="text-xs font-semibold uppercase tracking-wider text-subtle">Projected balance</p>
  <p class="text-3xl font-semibold tabular-nums tracking-tight">$61,480.00</p>
  <p class="text-sm text-muted">Includes 38 open invoices</p>
</div></div>`,
            `
<div class="card"><div class="card-body stack stack-sm">
  <p class="text-xs font-semibold uppercase tracking-wider text-subtle">Saldo projetado</p>
  <p class="text-3xl font-semibold tabular-nums tracking-tight">R$ 61.480,00</p>
  <p class="text-sm text-muted">Inclui 38 cobranças em aberto</p>
</div></div>`,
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
            - At most **three** text sizes per block and two families per site.
            - Hierarchy comes from size **and** weight **and** color together. Use a dark, large title and smaller support text in \`text-muted\`.
            - Reading line between 45 and 75 characters: \`max-w-prose\`, \`lead\` and \`prose\` already limit it.
            - One \`h1\` per page. Heading levels follow order (h2 after h1); the look comes from the class, not from the tag.
            - No all-caps text beyond short labels. No italics in whole paragraphs.
            `,
            `
            - No máximo **três tamanhos** de texto por bloco e duas famílias por site.
            - Hierarquia vem de tamanho **e** peso **e** cor juntos. Título escuro e grande, com apoio menor em \`text-muted\`.
            - Linha de leitura entre 45 e 75 caracteres: \`max-w-prose\`, \`lead\` e \`prose\` já limitam.
            - Um \`h1\` por página. Os níveis seguem a ordem (h2 depois de h1); a aparência vem da classe, não da tag.
            - Nada de texto todo em caixa alta além de rótulos curtos. Nada de itálico em parágrafos inteiros.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
