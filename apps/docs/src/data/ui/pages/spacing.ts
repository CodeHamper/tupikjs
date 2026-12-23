import { l } from '../../i18n';
import type { UiDocPage } from '../types';
import { tupikConfig } from '../shared';

const RADII = ['xs', 'sm', 'md', 'lg', 'xl', '2xl', '3xl', 'full'] as const;
const SHADOWS = ['xs', 'sm', 'md', 'lg', 'xl'] as const;

/** Degraus da escala mostrados na prévia: até 24 (6rem), sem 0 e px. */
const scaleSteps = tupikConfig.spacing.filter((step) => step !== 'px' && step !== '0' && Number(step) <= 24);

const scaleHtml = `<div class="mt-4">${scaleSteps
  .map((step) => `<div class="scale-row"><code>${step} = ${Number(step) * 4}px</code><span class="space-bar" style="width: calc(var(--tk-spacing) * ${step})"></span></div>`)
  .join('')}</div>`;

const scaleMarkdown = `Scale: ${tupikConfig.spacing.join(', ')} (times 0.25rem; \`px\` = 1px).`;

const radiusExample = RADII.map(
  (name) => `<div class="size-16 bg-primary-soft border border-primary rounded-${name} grid place-items-center text-xs">${name}</div>`,
).join('\n');

const shadowExample = SHADOWS.map(
  (name) => `<div class="size-24 bg-surface rounded-xl shadow-${name} grid place-items-center text-sm text-muted">shadow-${name}</div>`,
).join('\n');

const page: UiDocPage = {
  slug: 'spacing',
  group: 'foundations',
  order: 3,
  title: l('Spacing, radius and shadow', 'Espaço, raio e sombra'),
  description: l(
    'One spacing scale, proportional radii and soft shadows: the rhythm that makes a screen look designed.',
    'Uma única escala de espaço, raios proporcionais e sombras suaves: é o ritmo que faz a tela parecer desenhada.',
  ),
  sections: [
    {
      id: 'scale',
      title: l('Spacing scale', 'Escala de espaço'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'The number in the class times `--tk-spacing` (0.25rem). `p-4` = 16px, `gap-6` = 24px, `mt-12` = 48px. It works for `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl`, `m*`, `gap*`, `space-x/y-*`, `w-*`, `h-*` and `size-*`.',
            'O número da classe multiplicado por `--tk-spacing` (0.25rem). `p-4` = 16px, `gap-6` = 24px, `mt-12` = 48px. Vale para `p`, `px`, `py`, `pt`, `pr`, `pb`, `pl`, `m*`, `gap*`, `space-x/y-*`, `w-*`, `h-*` e `size-*`.',
          ),
        },
        {
          kind: 'html',
          html: l(scaleHtml, scaleHtml),
          markdown: l(scaleMarkdown, scaleMarkdown),
        },
      ],
    },
    {
      id: 'rhythm',
      title: l('Recommended rhythm', 'Ritmo recomendado'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Few values, always the same. That is what creates the feeling of order.

            | Distance | Value | How |
            | --- | --- | --- |
            | Between icon and text | 6 to 8px | already built into the components |
            | Inside a group (label and field, title and description) | 4 to 8px | \`stack-xs\`, \`field\` |
            | Between items of a block | 12 to 16px | \`stack\`, \`gap-4\` |
            | Between blocks of a section | 24 to 32px | \`stack-lg\`, \`gap-6\`, \`gap-8\` |
            | From the section title to the content | 40 to 64px | \`section-header\` already applies it |
            | Between sections of the page | 56 to 104px | \`section\` (fluid) |
            | Inside a card | 24px (16px compact, 32px spacious) | \`card-body\`, \`card-compact\`, \`card-spacious\` |

            **Proximity rule**: related things sit closer to each other than to unrelated things. If the gap between a title and its text equals the gap to the next block, the hierarchy disappears.
            `,
            `
            Poucos valores, sempre os mesmos. É isso que dá a sensação de ordem.

            | Distância | Valor | Como |
            | --- | --- | --- |
            | Entre ícone e texto | 6 a 8px | já embutido nos componentes |
            | Dentro de um grupo (rótulo e campo, título e descrição) | 4 a 8px | \`stack-xs\`, \`field\` |
            | Entre itens de um bloco | 12 a 16px | \`stack\`, \`gap-4\` |
            | Entre blocos de uma seção | 24 a 32px | \`stack-lg\`, \`gap-6\`, \`gap-8\` |
            | Título da seção até o conteúdo | 40 a 64px | \`section-header\` já aplica |
            | Entre seções da página | 56 a 104px | \`section\` (fluido) |
            | Dentro de um cartão | 24px (16px compacto, 32px folgado) | \`card-body\`, \`card-compact\`, \`card-spacious\` |

            **Regra de proximidade**: coisas relacionadas ficam mais perto entre si do que de coisas não relacionadas. Se o espaço entre o título e o texto é igual ao espaço até o próximo bloco, a hierarquia desaparece.
            `,
          ),
        },
      ],
    },
    {
      id: 'radius',
      title: l('Radius', 'Raio'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Every radius is multiplied by `--tk-radius-scale`. Controls use `--tk-radius-control` (lg) and cards use `--tk-radius-card` (xl). An element inside a rounded element takes a smaller radius than the outer one.',
            'Todos os raios são multiplicados por `--tk-radius-scale`. Controles usam `--tk-radius-control` (lg) e cartões `--tk-radius-card` (xl). Um elemento dentro de outro arredondado usa raio menor que o externo.',
          ),
        },
        {
          kind: 'example',
          html: l(radiusExample, radiusExample),
        },
      ],
    },
    {
      id: 'shadow',
      title: l('Shadow', 'Sombra'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Shadows have two layers, tinted with the neutral and stronger in the dark theme. A resting surface uses `xs` or `sm`; anything that floats (menu, modal) uses `lg` or `xl`.',
            'As sombras têm duas camadas, tingidas com o neutro, e são mais fortes no tema escuro. Superfícies paradas usam `xs` ou `sm`; o que flutua (menu, modal) usa `lg` ou `xl`.',
          ),
        },
        {
          kind: 'example',
          html: l(shadowExample, shadowExample),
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
            - Only values from the scale. No \`style="margin: 13px"\`.
            - Prefer \`gap\` (in \`stack\`, \`cluster\`, \`grid\`) to margins on each child.
            - More space between sections than inside them. A cramped page looks amateur; a page with room to breathe looks expensive.
            - One shadow per elevation level: do not mix \`shadow-xl\` into resting cards.
            - A border **or** a strong shadow, rarely both.
            `,
            `
            - Só valores da escala. Nada de \`style="margin: 13px"\`.
            - Prefira \`gap\` (em \`stack\`, \`cluster\`, \`grid\`) a margens em cada filho.
            - Mais espaço entre seções do que dentro delas. Página apertada parece amadora; página com respiro parece cara.
            - Uma sombra por nível de elevação: não misture \`shadow-xl\` em cartões parados.
            - Borda **ou** sombra forte, raramente as duas.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
