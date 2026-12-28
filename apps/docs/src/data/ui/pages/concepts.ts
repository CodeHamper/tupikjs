import { l } from '../../i18n';
import type { UiDocPage } from '../types';

const page: UiDocPage = {
  slug: 'concepts',
  group: 'start',
  order: 2,
  title: l('Concepts', 'Conceitos'),
  description: l(
    'How layers, semantic tokens and themes fit together, and why your own CSS always wins.',
    'Como as camadas, os tokens semânticos e os temas se encaixam, e por que seu CSS sempre ganha.',
  ),
  sections: [
    {
      id: 'layers',
      title: l('Cascade layers', 'Camadas de cascata'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            The file declares five layers, from the weakest to the strongest:

            \`\`\`css
            @layer tk.tokens, tk.base, tk.layout, tk.components, tk.utilities;
            \`\`\`

            What that means in practice:

            - A utility always beats a component: \`<div class="card p-8">\` increases the inner space without fighting for specificity.
            - **Any CSS of yours that is not inside a layer beats all of Tupik UI**, whatever the load order or specificity. You never need \`!important\`.
            - The base uses \`:where()\`, which has zero specificity: plain HTML already looks presentable, and any class overrides it.
            `,
            `
            O arquivo declara cinco camadas, da mais fraca para a mais forte:

            \`\`\`css
            @layer tk.tokens, tk.base, tk.layout, tk.components, tk.utilities;
            \`\`\`

            Consequências práticas:

            - Um utilitário sempre vence o componente: \`<div class="card p-8">\` aumenta o espaço interno sem brigar por especificidade.
            - **Qualquer CSS seu que não esteja numa camada vence todo o Tupik UI**, não importa a ordem de carregamento ou a especificidade. Você nunca precisa de \`!important\`.
            - A base usa \`:where()\`, que tem especificidade zero: HTML puro já fica apresentável, e qualquer classe pode sobrescrevê-la.
            `,
          ),
        },
      ],
    },
    {
      id: 'tokens',
      title: l('Tokens: palette and semantics', 'Tokens: paleta e semântica'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            There are two levels of variables:

            | Level | Example | Purpose |
            | --- | --- | --- |
            | Palette | \`--tk-brand-600\`, \`--tk-neutral-200\` | The scale of each color, from 50 to 950. It does not change with the theme. |
            | Semantic | \`--tk-fg-muted\`, \`--tk-surface\`, \`--tk-primary\`, \`--tk-border\` | The role of the color. It changes with the theme and inside inverted areas. |

            **Components only use semantic tokens**, and so should you: \`text-muted\` instead of \`text-neutral-600\`, \`bg-surface\` instead of \`bg-white\`. That way the dark theme and dark sections work without any extra class.
            `,
            `
            Há dois níveis de variável:

            | Nível | Exemplo | Para quê |
            | --- | --- | --- |
            | Paleta | \`--tk-brand-600\`, \`--tk-neutral-200\` | A escala de cada cor, de 50 a 950. Não muda com o tema. |
            | Semântico | \`--tk-fg-muted\`, \`--tk-surface\`, \`--tk-primary\`, \`--tk-border\` | O papel da cor. Muda com o tema e com áreas invertidas. |

            **Componentes só usam tokens semânticos**, e você deve fazer o mesmo: \`text-muted\` em vez de \`text-neutral-600\`, \`bg-surface\` em vez de \`bg-white\`. Assim o tema escuro e as seções escuras funcionam sem nenhuma classe extra.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid sm:grid-cols-2 gap-4">
  <div class="card"><div class="card-body stack stack-sm">
    <p class="font-semibold">Semantic (correct)</p>
    <p class="text-muted text-sm">text-muted, bg-surface and border-subtle follow the theme.</p>
  </div></div>
  <div class="card card-inverse"><div class="card-body stack stack-sm">
    <p class="font-semibold">Same HTML in an inverted area</p>
    <p class="text-muted text-sm">The secondary text stays readable because its token changes with the area.</p>
  </div></div>
</div>`,
            `
<div class="grid sm:grid-cols-2 gap-4">
  <div class="card"><div class="card-body stack stack-sm">
    <p class="font-semibold">Semântico (certo)</p>
    <p class="text-muted text-sm">text-muted, bg-surface e border-subtle acompanham o tema.</p>
  </div></div>
  <div class="card card-inverse"><div class="card-body stack stack-sm">
    <p class="font-semibold">Mesmo HTML numa área invertida</p>
    <p class="text-muted text-sm">O texto secundário continua legível porque o token muda junto.</p>
  </div></div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'themes',
      title: l('Light and dark themes', 'Tema claro e escuro'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            The theme is an attribute, set on any element:

            - \`data-theme="light"\`: light (default).
            - \`data-theme="dark"\`: dark.
            - \`data-theme="auto"\`: follows the operating system.

            On \`<html>\` it applies to the whole page; on a \`<section>\` it applies only to that section. A button with \`data-theme-toggle\` switches it, and \`ui.js\` remembers the choice.
            `,
            `
            O tema é um atributo, em qualquer elemento:

            - \`data-theme="light"\`: claro (padrão).
            - \`data-theme="dark"\`: escuro.
            - \`data-theme="auto"\`: segue o sistema operacional.

            No \`<html>\` vale para a página toda; numa \`<section>\` vale só para ela. Um botão com \`data-theme-toggle\` alterna o tema, e o \`ui.js\` guarda a escolha.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid sm:grid-cols-2 gap-4">
  <div data-theme="light" class="bg-canvas text-fg p-6 rounded-xl border stack stack-sm">
    <span class="badge badge-brand w-fit">Light</span>
    <p class="font-semibold">Received in March</p>
    <p class="text-3xl font-bold tracking-tight">$48,230</p>
    <button class="btn btn-primary btn-sm w-fit">View statement</button>
  </div>
  <div data-theme="dark" class="bg-canvas text-fg p-6 rounded-xl border stack stack-sm">
    <span class="badge badge-brand w-fit">Dark</span>
    <p class="font-semibold">Received in March</p>
    <p class="text-3xl font-bold tracking-tight">$48,230</p>
    <button class="btn btn-primary btn-sm w-fit">View statement</button>
  </div>
</div>`,
            `
<div class="grid sm:grid-cols-2 gap-4">
  <div data-theme="light" class="bg-canvas text-fg p-6 rounded-xl border stack stack-sm">
    <span class="badge badge-brand w-fit">Claro</span>
    <p class="font-semibold">Recebido em março</p>
    <p class="text-3xl font-bold tracking-tight">R$ 48.230</p>
    <button class="btn btn-primary btn-sm w-fit">Ver extrato</button>
  </div>
  <div data-theme="dark" class="bg-canvas text-fg p-6 rounded-xl border stack stack-sm">
    <span class="badge badge-brand w-fit">Escuro</span>
    <p class="font-semibold">Recebido em março</p>
    <p class="text-3xl font-bold tracking-tight">R$ 48.230</p>
    <button class="btn btn-primary btn-sm w-fit">Ver extrato</button>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'inverted-areas',
      title: l('Inverted areas', 'Áreas invertidas'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`section-inverse`, `card-inverse`, `cta-band`, `sidebar-dark` and `toast-inverse` change the background and also redefine the text, border and surface tokens inside them. Components placed there stay correct.',
            '`section-inverse`, `card-inverse`, `cta-band`, `sidebar-dark` e `toast-inverse` trocam fundo e também redefinem os tokens de texto, borda e superfície dentro delas. Os componentes colocados ali continuam corretos.',
          ),
        },
      ],
    },
    {
      id: 'local-variables',
      title: l('Tuning with local variables', 'Ajuste por variável local'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Primitives and components read local variables with a default value. Use \`style\` only for them, never for color:

            | Variable | Where | Example |
            | --- | --- | --- |
            | \`--gap\` | \`stack\`, \`cluster\`, \`grid-auto\`, \`split\`, \`bars\` | \`style="--gap: 2rem"\` |
            | \`--min\` | \`grid-auto\` | minimum width of each column |
            | \`--split\` | \`split\` | \`style="--split: 2fr 1fr"\` |
            | \`--max\` | \`container\` | maximum width |
            | \`--size\` | \`avatar\`, \`icon-box\`, \`spinner\` | size |
            | \`--value\` | \`progress\` | \`style="--value: 62%"\` |
            | \`--v\`, \`--h\` | \`bars\` | height of each bar (0 to 1) and of the chart |
            | \`--ratio\` | \`frame\`, \`card-media\` | \`style="--ratio: 4 / 3"\` |
            | \`--modal-w\` | \`modal\` | modal width |
            `,
            `
            Primitivas e componentes leem variáveis locais com valor padrão. Use \`style\` só para elas, nunca para cor:

            | Variável | Onde | Exemplo |
            | --- | --- | --- |
            | \`--gap\` | \`stack\`, \`cluster\`, \`grid-auto\`, \`split\`, \`bars\` | \`style="--gap: 2rem"\` |
            | \`--min\` | \`grid-auto\` | largura mínima da coluna |
            | \`--split\` | \`split\` | \`style="--split: 2fr 1fr"\` |
            | \`--max\` | \`container\` | largura máxima |
            | \`--size\` | \`avatar\`, \`icon-box\`, \`spinner\` | tamanho |
            | \`--value\` | \`progress\` | \`style="--value: 62%"\` |
            | \`--v\`, \`--h\` | \`bars\` | altura de cada barra (0 a 1) e do gráfico |
            | \`--ratio\` | \`frame\`, \`card-media\` | \`style="--ratio: 4 / 3"\` |
            | \`--modal-w\` | \`modal\` | largura do modal |
            `,
          ),
        },
      ],
    },
    {
      id: 'state-attributes',
      title: l('State by attribute, not by class', 'Estado por atributo, não por classe'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            States use the accessibility attributes you would write anyway, so each piece of information lives in one place:

            | State | Attribute |
            | --- | --- |
            | Current page in the menu | \`aria-current="page"\` |
            | Active tab | \`aria-selected="true"\` |
            | Toggled button | \`aria-pressed="true"\` |
            | Field with an error | \`aria-invalid="true"\` |
            | Loading | \`aria-busy="true"\` |
            | Disabled | \`disabled\` or \`aria-disabled="true"\` |
            | Number trend | \`data-trend="up"\` / \`"down"\` |
            `,
            `
            Os estados usam os atributos de acessibilidade que você escreveria de qualquer forma, e cada informação fica num lugar só:

            | Estado | Atributo |
            | --- | --- |
            | Página atual no menu | \`aria-current="page"\` |
            | Aba ativa | \`aria-selected="true"\` |
            | Botão ligado | \`aria-pressed="true"\` |
            | Campo com erro | \`aria-invalid="true"\` |
            | Carregando | \`aria-busy="true"\` |
            | Desabilitado | \`disabled\` ou \`aria-disabled="true"\` |
            | Tendência de número | \`data-trend="up"\` / \`"down"\` |
            `,
          ),
        },
      ],
    },
    {
      id: 'js',
      title: l('What ui.js does', 'O que o ui.js faz'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Everything works without JavaScript, except what needs it. The file (about 12.3 kB gzip, no dependencies) only adds:

            - Tabs: click and arrow keys on \`[role="tablist"]\`.
            - Modal: \`data-open="id"\` opens it, \`data-close\` closes it, a click on the backdrop closes it.
            - \`<details>\` menus: they close on an outside click and with Esc.
            - Theme: \`data-theme-toggle\`, with the choice saved.
            - Dismiss: \`data-dismiss\` removes the notice or toast.
            `,
            `
            Tudo funciona sem JS, exceto o que depende dele. O arquivo (cerca de 12,3 kB em gzip, sem dependências) só adiciona:

            - Abas: clique e setas do teclado em \`[role="tablist"]\`.
            - Modal: \`data-open="id"\` abre, \`data-close\` fecha, clicar no fundo também fecha.
            - Menus \`<details>\`: fecham ao clicar fora e com Esc.
            - Tema: \`data-theme-toggle\` alterna o tema, e a escolha fica salva.
            - Dispensar: \`data-dismiss\` remove o aviso ou o toast.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
