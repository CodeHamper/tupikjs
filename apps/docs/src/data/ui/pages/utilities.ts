import { l, type Localized } from '../../i18n';
import type { UiDocPage, UiSection } from '../types';
import { tupikConfig, uiClasses } from '../shared';

interface UtilityGroup {
  id: string;
  en: string;
  pt: string;
  /** Classes que pertencem ao grupo. Cada classe entra no primeiro grupo que casar. */
  match: RegExp;
}

const UTILITY_GROUPS: readonly UtilityGroup[] = [
  { id: 'display', en: 'Display', pt: 'Exibição', match: /^(block|inline-block|inline|flex|inline-flex|grid|inline-grid|contents|flow-root|table|hidden)$/ },
  { id: 'position', en: 'Position', pt: 'Posição', match: /^(static|relative|absolute|fixed|sticky|isolate|inset-.*|(top|right|bottom|left)-.*|z-.*)$/ },
  { id: 'flex-and-alignment', en: 'Flex and alignment', pt: 'Flex e alinhamento', match: /^(flex-.*|grow.*|shrink.*|order-.*|items-.*|justify-.*|self-.*|place-.*|content-.*)$/ },
  { id: 'grid', en: 'Grid', pt: 'Grid', match: /^(grid-cols-.*|col-span-.*|grid-rows-.*|row-span-.*|grid-flow-.*)$/ },
  { id: 'spacing', en: 'Spacing', pt: 'Espaço', match: /^(-?(p|px|py|pt|pr|pb|pl|m|mx|my|mt|mr|mb|ml)-.*|gap.*|space-.*)$/ },
  { id: 'size', en: 'Size', pt: 'Tamanho', match: /^(w-.*|h-.*|size-.*|min-.*|max-.*)$/ },
  { id: 'typography', en: 'Typography', pt: 'Tipografia', match: /^(font-.*|text-(xs|sm|base|lg|xl|\dxl|left|center|right|justify|balance|pretty)|leading-.*|tracking-.*|italic|not-italic|uppercase|lowercase|capitalize|normal-case|underline.*|line-through|no-underline|truncate|whitespace-.*|break-words|tabular-nums|antialiased|line-clamp-.*|list-.*)$/ },
  { id: 'color', en: 'Color', pt: 'Cor', match: /^(text|bg|border)-(neutral|brand|accent|success|warning|danger|info|white|black|transparent|current|inherit|canvas|surface.*|primary.*|inverse|fg|muted|subtle|on-.*|success.*|warning.*|danger.*|info.*|strong|gradient-brand|grid)/ },
  { id: 'border-and-radius', en: 'Border and radius', pt: 'Borda e raio', match: /^(border(-[trblxy])?(-\d)?|border-(dashed|dotted)|rounded.*|divide-.*)$/ },
  { id: 'effects', en: 'Effects', pt: 'Efeitos', match: /^(shadow-.*|ring.*|opacity-.*|backdrop-.*|blur-.*)$/ },
  { id: 'motion', en: 'Motion', pt: 'Movimento', match: /^(-?translate-.*|scale-.*|rotate-.*|transition.*|duration-.*|ease-.*)$/ },
  { id: 'interaction-and-media', en: 'Interaction and media', pt: 'Interação e mídia', match: /^(cursor-.*|select-.*|pointer-events-.*|object-.*|aspect-.*|overflow.*)$/ },
  { id: 'accessibility-and-visibility', en: 'Accessibility and visibility', pt: 'Acessibilidade e visibilidade', match: /^(sr-only|not-sr-only|visible|invisible)$/ },
];

/** Classes de utilitário, sem as variantes com prefixo (md:, hover:...). Começam em "block", como em classes.txt. */
const baseClasses = (): string[] => {
  const start = uiClasses.indexOf('block');
  return uiClasses.slice(start).filter((name) => !name.includes(':'));
};

/** Distribui as classes pelos grupos; o que sobra vai para "Outros". */
const groupClasses = (): Array<{ group: UtilityGroup | null; list: string[] }> => {
  const used = new Set<string>();
  const groups: Array<{ group: UtilityGroup | null; list: string[] }> = UTILITY_GROUPS.map((group) => {
    const list = baseClasses().filter((name) => !used.has(name) && group.match.test(name));
    list.forEach((name) => used.add(name));
    return { group, list };
  });
  const rest = baseClasses().filter((name) => !used.has(name));
  if (rest.length > 0) groups.push({ group: null, list: rest });
  return groups;
};

/** Agrupa escalas longas para caber: "p-0 ... p-48" vira uma linha. */
const compact = (list: string[]): string[] => {
  const families = new Map<string, Array<string | null>>();
  for (const name of list) {
    const match = name.match(/^(-?[a-z-]+?)-((?:\d|px|auto|full|screen|fit|min|max|\d\/\d).*)$/);
    const key = match ? match[1] : name;
    if (!families.has(key)) families.set(key, []);
    families.get(key)?.push(match ? match[2] : null);
  }
  return [...families.entries()].map(([key, values]) => (values[0] === null ? `\`${key}\`` : `\`${key}-{${values.join(', ')}}\``));
};

const countVariants = (prefix: string): number => uiClasses.filter((name) => name.startsWith(`${prefix}:`)).length;

const groupSections = (): UiSection[] =>
  groupClasses().map(({ group, list }) => {
    const text = compact(list).join(', ');
    return {
      id: group ? group.id : 'other',
      title: group ? l(group.en, group.pt) : l('Other', 'Outros'),
      blocks: [{ kind: 'md', text: l(text, text) }],
    };
  });

const breakpointRows = Object.entries(tupikConfig.breakpoints)
  .map(([name, value]) => `| \`${name}:\` | from ${value} (${parseFloat(value) * 16}px) | \`${name}:grid-cols-3\` |`)
  .join('\n            ');

const breakpointRowsPt = Object.entries(tupikConfig.breakpoints)
  .map(([name, value]) => `| \`${name}:\` | a partir de ${value} (${parseFloat(value) * 16}px) | \`${name}:grid-cols-3\` |`)
  .join('\n            ');

const variantCounts = (pt: boolean): Localized => {
  const responsive = Object.keys(tupikConfig.breakpoints).length;
  const hover = countVariants('hover');
  const focus = countVariants('focus');
  const groupHover = countVariants('group-hover');
  const md = countVariants('md');
  const en = `Generated variants: ${md} with the \`md:\` prefix, ${hover} with hover, ${focus} with focus, ${groupHover} with group-hover. The config has ${responsive} breakpoints.`;
  const ptText = `Variantes geradas: ${md} com o prefixo \`md:\`, ${hover} com hover, ${focus} com foco, ${groupHover} com group-hover. A configuração tem ${responsive} pontos de quebra.`;
  return l(en, ptText);
};

const page: UiDocPage = {
  slug: 'utilities',
  group: 'foundations',
  order: 5,
  title: l('Utilities', 'Utilitários'),
  description: l(
    `Reference for the ${baseClasses().length} utility classes and the responsive, hover and focus variants.`,
    `Referência das ${baseClasses().length} classes utilitárias e das variantes responsivas, hover e foco.`,
  ),
  sections: [
    {
      id: 'how-to-read',
      title: l('How to read the classes', 'Como ler as classes'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Each utility does one thing: \`flex\`, \`gap-4\`, \`text-muted\`. They beat components (the strongest layer), so they serve to adjust things without new CSS.

            | Prefix | When it applies | Example |
            | --- | --- | --- |
            ${breakpointRows}
            | \`hover:\` | mouse over | \`hover:bg-surface-2\` |
            | \`focus:\` | keyboard focus | \`focus:shadow-md\` |
            | \`group-hover:\` | mouse over the parent with \`group\` | \`group-hover:text-primary\` |

            ${variantCounts(false).en}

            > **The full list, one class per line, is at [/ui/assets/classes.txt](/ui/assets/classes.txt).** Agents should check that file before using a class.
            `,
            `
            Cada utilitário faz uma coisa: \`flex\`, \`gap-4\`, \`text-muted\`. Eles vencem componentes (camada mais forte), então servem para ajustar sem CSS novo.

            | Prefixo | Quando vale | Exemplo |
            | --- | --- | --- |
            ${breakpointRowsPt}
            | \`hover:\` | mouse sobre o elemento | \`hover:bg-surface-2\` |
            | \`focus:\` | foco por teclado | \`focus:shadow-md\` |
            | \`group-hover:\` | mouse sobre o pai, que tem \`group\` | \`group-hover:text-primary\` |

            ${variantCounts(true).pt}

            > **A lista completa, uma classe por linha, está em [/ui/assets/classes.txt](/ui/assets/classes.txt).** Agentes devem consultar esse arquivo antes de usar uma classe.
            `,
          ),
        },
      ],
    },
    ...groupSections(),
    {
      id: 'responsive',
      title: l('Which ones have responsive versions', 'Quais têm versão responsiva'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Display, position, flex direction and alignment, grid columns and span, gap, padding (p, px, py, pt, pb), margin (mx, my, mt, mb, auto), width (full, auto, fractions), max-w, size and text alignment, order. Responsive spacing scales use the steps 0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24 and 32.',
            'Exibição, posição, direção e alinhamento de flex, colunas e span de grid, gap, padding (p, px, py, pt, pb), margin (mx, my, mt, mb, auto), largura (full, auto, frações), max-w, tamanho e alinhamento de texto, ordem. Escalas de espaço responsivas usam os degraus 0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 24 e 32.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 w-full">
  <div class="card card-compact"><div class="card-body text-sm">1 column on a phone</div></div>
  <div class="card card-compact"><div class="card-body text-sm">2 from sm</div></div>
  <div class="card card-compact"><div class="card-body text-sm">4 from lg</div></div>
  <div class="card card-compact hidden lg:block"><div class="card-body text-sm">lg only</div></div>
</div>`,
            `
<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 w-full">
  <div class="card card-compact"><div class="card-body text-sm">1 coluna no celular</div></div>
  <div class="card card-compact"><div class="card-body text-sm">2 a partir de sm</div></div>
  <div class="card card-compact"><div class="card-body text-sm">4 a partir de lg</div></div>
  <div class="card card-compact hidden lg:block"><div class="card-body text-sm">só no lg</div></div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'hover-example',
      title: l('Example: hover', 'Exemplo: hover'),
      blocks: [
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<a href="#" class="card card-interactive w-full max-w-sm">
  <div class="card-body cluster cluster-between">
    <span class="font-semibold hover:text-primary transition">March report</span>
    <svg class="icon text-subtle hover:translate-x-1 transition" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
  </div>
</a>`,
            `
<a href="#" class="card card-interactive w-full max-w-sm">
  <div class="card-body cluster cluster-between">
    <span class="font-semibold hover:text-primary transition">Relatório de março</span>
    <svg class="icon text-subtle hover:translate-x-1 transition" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>
  </div>
</a>`,
          ),
        },
      ],
    },
  ],
};

export default page;
