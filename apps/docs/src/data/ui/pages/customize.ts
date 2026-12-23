import { l } from '../../i18n';
import type { UiDocPage } from '../types';
import { tupikConfig } from '../shared';

const PRESET_NAMES = Object.keys(tupikConfig.brandPresets);

/** Variáveis do :root que o site expõe como ajuste (raio e sombra ficam em Espaço, raio e sombra). */
const ROOT_VARIABLES = Object.entries(tupikConfig.root).filter(([name]) => !name.startsWith('radius-') && !name.startsWith('shadow-'));

const truncate = (value: string): string => (value.length > 40 ? `${value.slice(0, 38)}…` : value);

const presetsExample = PRESET_NAMES.map(
  (name) =>
    `<div data-brand="${name}" class="card card-compact"><div class="card-body cluster"><span class="badge badge-brand">${name}</span><button class="btn btn-primary btn-sm">Subscribe</button><button class="btn btn-soft btn-sm">Details</button></div></div>`,
).join('\n');

const presetsExamplePt = PRESET_NAMES.map(
  (name) =>
    `<div data-brand="${name}" class="card card-compact"><div class="card-body cluster"><span class="badge badge-brand">${name}</span><button class="btn btn-primary btn-sm">Assinar</button><button class="btn btn-soft btn-sm">Detalhes</button></div></div>`,
).join('\n');

const page: UiDocPage = {
  slug: 'customize',
  group: 'start',
  order: 3,
  title: l('Customize', 'Personalizar'),
  description: l(
    'Change the brand, radius, density and font with a few variables, or build your own copy from the config.',
    'Troque marca, raio, densidade e fonte com algumas variáveis, ou gere um build próprio a partir do arquivo de config.',
  ),
  sections: [
    {
      id: 'brand',
      title: l('Brand in one number', 'Marca em um número'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            The \`brand\`, \`accent\` and \`neutral\` palettes are computed in OKLCH from a hue (\`-h\`, 0 to 360) and a chroma (\`-c\`, saturation). Changing the hue recolors buttons, links, focus rings, charts and highlights, while keeping the same lightness on each step, so contrast holds.

            \`\`\`css
            :root {
              --tk-brand-h: 292;   /* violet */
              --tk-brand-c: 0.2;
              --tk-accent-h: 40;   /* supporting color */
            }
            \`\`\`

            Your CSS sits outside the layers, so this rule wins without \`!important\`.
            `,
            `
            As paletas \`brand\`, \`accent\` e \`neutral\` são calculadas em OKLCH a partir de matiz (\`-h\`, 0 a 360) e croma (\`-c\`, saturação). Mudar o matiz recolore botões, links, foco, gráficos e destaques, e a luminosidade de cada degrau se mantém, então o contraste é preservado.

            \`\`\`css
            :root {
              --tk-brand-h: 292;   /* violeta */
              --tk-brand-c: 0.2;
              --tk-accent-h: 40;   /* cor de apoio */
            }
            \`\`\`

            Como o seu CSS fica fora das camadas, essa regra vence sem \`!important\`.
            `,
          ),
        },
      ],
    },
    {
      id: 'presets',
      title: l('Ready-made brands', 'Marcas prontas'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `Shortcut with \`data-brand\` on any element: ${PRESET_NAMES.map((name) => `\`${name}\``).join(', ')}.`,
            `Atalho com \`data-brand\` em qualquer elemento: ${PRESET_NAMES.map((name) => `\`${name}\``).join(', ')}.`,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(presetsExample, presetsExamplePt),
        },
      ],
    },
    {
      id: 'radius-density',
      title: l('Radius and density', 'Raio e densidade'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - \`--tk-radius-scale\`: multiplies every radius. \`0\` makes everything square, \`1\` is the default, \`1.6\` is quite round.
            - \`--tk-spacing\`: the unit of the spacing scale (default \`0.25rem\`). \`0.22rem\` makes data screens denser; \`0.28rem\` makes them airier.

            Both work on any element, not only on \`:root\`.
            `,
            `
            - \`--tk-radius-scale\`: multiplica todos os raios. \`0\` deixa tudo reto, \`1\` é o padrão, \`1.6\` fica bem arredondado.
            - \`--tk-spacing\`: a unidade da escala de espaço (padrão \`0.25rem\`). \`0.22rem\` deixa telas de dados mais densas; \`0.28rem\`, mais arejadas.

            Funcionam em qualquer elemento, não só no \`:root\`.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="card card-compact" style="--tk-radius-scale: 0"><div class="card-body cluster"><span class="text-sm text-muted">Square</span><button class="btn btn-primary btn-sm">Save</button><input class="input input-sm w-40" placeholder="Search" aria-label="Search"></div></div>
<div class="card card-compact"><div class="card-body cluster"><span class="text-sm text-muted">Default</span><button class="btn btn-primary btn-sm">Save</button><input class="input input-sm w-40" placeholder="Search" aria-label="Search"></div></div>
<div class="card card-compact" style="--tk-radius-scale: 1.8"><div class="card-body cluster"><span class="text-sm text-muted">Round</span><button class="btn btn-primary btn-sm">Save</button><input class="input input-sm w-40" placeholder="Search" aria-label="Search"></div></div>`,
            `
<div class="card card-compact" style="--tk-radius-scale: 0"><div class="card-body cluster"><span class="text-sm text-muted">Reto</span><button class="btn btn-primary btn-sm">Salvar</button><input class="input input-sm w-40" placeholder="Buscar" aria-label="Buscar"></div></div>
<div class="card card-compact"><div class="card-body cluster"><span class="text-sm text-muted">Padrão</span><button class="btn btn-primary btn-sm">Salvar</button><input class="input input-sm w-40" placeholder="Buscar" aria-label="Buscar"></div></div>
<div class="card card-compact" style="--tk-radius-scale: 1.8"><div class="card-body cluster"><span class="text-sm text-muted">Redondo</span><button class="btn btn-primary btn-sm">Salvar</button><input class="input input-sm w-40" placeholder="Buscar" aria-label="Buscar"></div></div>`,
          ),
        },
      ],
    },
    {
      id: 'font',
      title: l('Font', 'Fonte'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`\`\`css
            :root {
              --tk-font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
              --tk-font-display: "Fraunces", Georgia, serif;   /* only display and headline titles */
            }
            \`\`\`

            Load the font yourself (Google Fonts, your own file). Use at most two families: one for text and, if you want personality, one for titles.
            `,
            `
            \`\`\`css
            :root {
              --tk-font-sans: "Inter", ui-sans-serif, system-ui, sans-serif;
              --tk-font-display: "Fraunces", Georgia, serif;   /* só títulos display e headline */
            }
            \`\`\`

            Carregue a fonte você mesmo (Google Fonts, arquivo próprio). Use no máximo duas famílias: uma de texto e, se quiser personalidade, uma de título.
            `,
          ),
        },
      ],
    },
    {
      id: 'variables',
      title: l('Main variables', 'Variáveis principais'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            | Variable | Default |
            | --- | --- |
            ${ROOT_VARIABLES.map(([name, value]) => `| \`--tk-${name}\` | \`${truncate(value)}\` |`).join('\n            ')}
            `,
            `
            | Variável | Padrão |
            | --- | --- |
            ${ROOT_VARIABLES.map(([name, value]) => `| \`--tk-${name}\` | \`${truncate(value)}\` |`).join('\n            ')}
            `,
          ),
        },
      ],
    },
    {
      id: 'own-build',
      title: l('Your own build', 'Build próprio'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            To change the spacing scale, the breakpoints, the theme tokens or add palettes, edit \`ui.config.mjs\` and build again:

            \`\`\`bash
            npm run build      # generates dist/ui.css, ui.min.css, ui.js and classes.txt
            npm run dev        # rebuilds on every change
            \`\`\`

            The config has: \`breakpoints\`, \`spacing\`, \`root\` (loose tokens), \`fontSizes\`, \`maxWidths\`, \`colors\` (palettes and lightness curves), \`brandPresets\` and \`themes\` (light and dark). Comments inside the file explain each block.
            `,
            `
            Para mudar a escala de espaço, os pontos de quebra, os tokens de tema ou adicionar paletas, edite \`ui.config.mjs\` e gere o build de novo:

            \`\`\`bash
            npm run build      # gera dist/ui.css, ui.min.css, ui.js e classes.txt
            npm run dev        # refaz a cada mudança
            \`\`\`

            O config tem: \`breakpoints\`, \`spacing\`, \`root\` (tokens soltos), \`fontSizes\`, \`maxWidths\`, \`colors\` (paletas e curvas de luminosidade), \`brandPresets\` e \`themes\` (claro e escuro). Comentários dentro do arquivo explicam cada bloco.
            `,
          ),
        },
      ],
    },
    {
      id: 'custom-component',
      title: l('Writing your own component', 'Criando um componente seu'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Write it in the components layer and use only semantic tokens. It will work in dark mode and lose to utilities, like the built-in ones:

            \`\`\`css
            @layer tk.components {
              .plan-chip {
                display: inline-flex;
                gap: 0.5rem;
                padding: 0.25rem 0.75rem;
                color: var(--tk-primary-soft-fg);
                background: var(--tk-primary-soft);
                border-radius: var(--tk-radius-full);
              }
            }
            \`\`\`
            `,
            `
            Escreva-o na camada de componentes e use só tokens semânticos. Assim ele funciona no tema escuro e perde para os utilitários, como acontece com os nativos:

            \`\`\`css
            @layer tk.components {
              .plan-chip {
                display: inline-flex;
                gap: 0.5rem;
                padding: 0.25rem 0.75rem;
                color: var(--tk-primary-soft-fg);
                background: var(--tk-primary-soft);
                border-radius: var(--tk-radius-full);
              }
            }
            \`\`\`
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
