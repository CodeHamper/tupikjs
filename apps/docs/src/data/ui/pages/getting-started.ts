import { l } from '../../i18n';
import type { UiDocPage } from '../types';
import { pinnedUiFile } from '../../../lib/ui-integrity';
import { UI_CDN_RANGE, uiCdn } from '../shared';

const CSS = uiCdn('ui.min.css');
const JS = uiCdn('ui.js');
const PINNED_CSS = pinnedUiFile('ui.min.css');
const PINNED_JS = pinnedUiFile('ui.js');

/** Em produção: versão exata e SRI, para o navegador recusar um arquivo diferente do publicado. */
const PINNED_SNIPPET = `<link rel="stylesheet" href="${PINNED_CSS.href}" integrity="${PINNED_CSS.integrity}" crossorigin="anonymous">
            <script src="${PINNED_JS.href}" integrity="${PINNED_JS.integrity}" crossorigin="anonymous" defer></script>`;

/** Pacotes opcionais, na ordem em que aparecem. */
const OPTIONAL_PACKAGES = [
  { name: '@tupik/ui-motion', page: 'motion', en: 'motion effects', pt: 'efeitos de movimento' },
  { name: '@tupik/ui-charts', page: 'charts', en: 'charts', pt: 'gráficos' },
  { name: '@tupik/ui-icons', page: 'icons', en: 'the icon set', pt: 'o conjunto de ícones' },
  { name: '@tupik/ui-blocks', page: 'blocks', en: 'ready-made blocks', pt: 'blocos prontos' },
] as const;

const optionalListEn = OPTIONAL_PACKAGES.map(
  (p) => `- \`${p.name}\`: ${p.en}. [Read the docs](/ui/docs/${p.page}/).`,
).join('\n');
const optionalListPt = OPTIONAL_PACKAGES.map(
  (p) => `- \`${p.name}\`: ${p.pt}. [Veja a documentação](/ui/docs/${p.page}/).`,
).join('\n');

const page: UiDocPage = {
  slug: 'getting-started',
  group: 'start',
  order: 1,
  title: l('Getting started', 'Começar'),
  description: l(
    'Install Tupik UI in a minute and build the first page with ready-made components.',
    'Instale o Tupik UI em um minuto e monte a primeira página com componentes prontos.',
  ),
  sections: [
    {
      id: 'install',
      title: l('Install', 'Instalar'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            There are three ways. All of them deliver the same two files: \`ui.css\` (required) and \`ui.js\` (optional, only for tabs, modals, menus and theme switching; entrances belong to \`@tupik/ui-motion\`).

            ### From the CDN

            jsDelivr serves the files straight from npm, minified. \`@${UI_CDN_RANGE}\` gets fixes without breaking changes:

            \`\`\`html
            <link rel="stylesheet" href="${CSS}">
            <script src="${JS}" defer></script>
            \`\`\`

            In production, pin the exact version and add the integrity hash, so the browser refuses a file that differs from the published one:

            \`\`\`html
            ${PINNED_SNIPPET}
            \`\`\`

            ### From npm

            \`\`\`bash
            npm install @tupik/ui
            \`\`\`

            \`\`\`js
            import '@tupik/ui';        // dist/ui.css
            import '@tupik/ui/js';     // optional behavior
            \`\`\`

            ### By copying the files

            Copy \`dist/ui.min.css\` and \`dist/ui.js\` from the npm package and serve them next to your site.

            ### Load only the groups a page uses

            The full \`ui.css\` is the easy choice. A page that uses a few components can load its groups instead. Each one is also available minified (\`/min\`). Import \`base\` first: it holds the tokens that every other group reads.

            \`\`\`js
            import '@tupik/ui/css/base';     // tokens, reset, layout: always first
            import '@tupik/ui/css/actions';  // buttons, badges, alerts, avatars, cards
            import '@tupik/ui/css/forms';    // fields, checkboxes, switches, dates, upload
            import '@tupik/ui/css/navigation'; // nav bars, tabs, menus, tree, app shell, resizable panels
            \`\`\`

            | Entry | gzip (minified) |
            | --- | --- |
            | \`base\` | 4.1 kB |
            | \`base/scoped\` (instead of \`base\`, for a page that is not yours) | 4.2 kB |
            | \`actions\` | 3.2 kB |
            | \`forms\` | 4.7 kB |
            | \`navigation\` | 3.5 kB |
            | \`overlays\` (modal, drawer, sheet, command palette, popover, toast, skeleton, loading) | 2.8 kB |
            | \`data\` (tables, stats, lists, prose, carousel) | 3.6 kB |
            | \`chat\` | 2.4 kB |
            | \`effects\` | 1.5 kB |
            | \`utilities\` (every utility class) | 16.8 kB |
            | all of it (\`ui.min.css\`) | 36.6 kB |

            The script is 12.3 kB gzip minified (\`@tupik/ui/js\`); the readable source is \`@tupik/ui/js/readable\`. The [data table](/ui/docs/data-display/#data-table) has a script of its own, 1.5 kB (\`@tupik/ui/js/data\`), and the [masked fields](/ui/docs/form-fields/#mask) have theirs, 1.6 kB (\`@tupik/ui/js/mask\`), loaded only on pages with masked fields, and the [QR code generator](/ui/docs/content/#qr-code) has one too, 3.8 kB (\`@tupik/ui/js/qr\`). Blocks and charts are separate packages: a page that does not import them does not load them. The sizes are the build of this version; the README of \`@tupik/ui\` lists them with the full definition of each entry.

            ### Inside a page that is not yours

            \`base\` resets the whole page (\`html\`, \`body\`, \`h1\`, \`a\`, \`button\`...). For a widget or a region inside someone else's site, import \`@tupik/ui/css/base/scoped\` instead and put \`class="tk-scope"\` on the element that wraps the region. It is generated from the same source as \`base\`: the reset, the typography and the layout primitives apply only inside \`.tk-scope\`, with the same zero specificity, and the page around it keeps its own styles.

            \`\`\`js
            import '@tupik/ui/css/base/scoped'; // tokens, plus reset and layout only inside .tk-scope
            import '@tupik/ui/css/actions';     // the groups, as usual
            \`\`\`

            \`\`\`html
            <div class="tk-scope" data-theme="light">
              <h2>Your order</h2>
              <button class="btn btn-primary">Pay</button>
            </div>
            \`\`\`

            The \`.tk-scope\` element takes what \`html\` and \`body\` set on a page (box sizing, font, line height, text colour and the canvas background), not the page-level settings (\`text-size-adjust\`, smooth scrolling, \`scroll-padding-top\`, \`min-height: 100dvh\`). Put \`data-theme\` or \`data-brand\` on it to theme only the region. The \`color-scheme\` stays in the region too: the tokens of this entry do not set it on \`:root\` (that would make the browser ignore the page's \`<meta name="color-scheme">\`), only \`.tk-scope\` and the themes inside it get it. The layout classes apply to elements inside \`.tk-scope\`, not to the \`.tk-scope\` element itself: put \`stack\` or \`container\` on a child. Components and utilities are classes and need no scope; keep toasts and dialogs inside the region if they should get the reset.
            `,
            `
            Há três jeitos. Todos entregam os mesmos dois arquivos: \`ui.css\` (obrigatório) e \`ui.js\` (opcional, só para abas, modais, menus e troca de tema; as animações de entrada ficam no \`@tupik/ui-motion\`).

            ### Pelo CDN

            O jsDelivr serve os arquivos direto do npm, já minificados. \`@${UI_CDN_RANGE}\` recebe correções sem mudanças incompatíveis:

            \`\`\`html
            <link rel="stylesheet" href="${CSS}">
            <script src="${JS}" defer></script>
            \`\`\`

            Em produção, fixe a versão exata e use o hash de integridade, para o navegador recusar um arquivo diferente do publicado:

            \`\`\`html
            ${PINNED_SNIPPET}
            \`\`\`

            ### Pelo npm

            \`\`\`bash
            npm install @tupik/ui
            \`\`\`

            \`\`\`js
            import '@tupik/ui';        // dist/ui.css
            import '@tupik/ui/js';     // comportamento opcional
            \`\`\`

            ### Copiando os arquivos

            Copie \`dist/ui.min.css\` e \`dist/ui.js\` do pacote no npm e sirva junto do seu site.

            ### Carregue só os grupos que a página usa

            O \`ui.css\` inteiro é a escolha mais simples. Uma página que usa poucos componentes pode carregar os grupos dela. Cada um também existe minificado (\`/min\`). Importe \`base\` primeiro: ela traz os tokens que os outros grupos leem.

            \`\`\`js
            import '@tupik/ui/css/base';       // tokens, reset, layout: sempre primeiro
            import '@tupik/ui/css/actions';    // botões, selos, alertas, avatares, cartões
            import '@tupik/ui/css/forms';      // campos, caixas, interruptores, datas, envio de arquivo
            import '@tupik/ui/css/navigation'; // barras de navegação, abas, menus, árvore, casca do app, painéis
            \`\`\`

            | Entrada | gzip (minificado) |
            | --- | --- |
            | \`base\` | 4,1 kB |
            | \`base/scoped\` (no lugar de \`base\`, numa página que não é sua) | 4,2 kB |
            | \`actions\` | 3,2 kB |
            | \`forms\` | 4,7 kB |
            | \`navigation\` | 3,5 kB |
            | \`overlays\` (modal, gaveta, folha, paleta de comandos, popover, aviso, esqueleto, carregamento) | 2,8 kB |
            | \`data\` (tabelas, indicadores, listas, texto longo, carrossel) | 3,6 kB |
            | \`chat\` | 2,4 kB |
            | \`effects\` | 1,5 kB |
            | \`utilities\` (todas as classes utilitárias) | 16,8 kB |
            | tudo (\`ui.min.css\`) | 36,6 kB |

            O script tem 12,3 kB em gzip minificado (\`@tupik/ui/js\`); a fonte legível é \`@tupik/ui/js/readable\`. A [tabela de dados](/ui/docs/data-display/#data-table) tem um script próprio, de 1,5 kB (\`@tupik/ui/js/data\`), e os [campos com máscara](/ui/docs/form-fields/#mask) têm o deles, de 1,6 kB (\`@tupik/ui/js/mask\`), carregado só em páginas com campos mascarados, e o [gerador de código QR](/ui/docs/content/#qr-code) também tem o seu, de 3,8 kB (\`@tupik/ui/js/qr\`). Blocos e gráficos são pacotes separados: a página que não os importa não os carrega. Os tamanhos são do build desta versão; o README do \`@tupik/ui\` lista essas entradas com a definição completa de cada uma.

            ### Dentro de uma página que não é sua

            \`base\` reinicia a página inteira (\`html\`, \`body\`, \`h1\`, \`a\`, \`button\`...). Para um widget ou uma região dentro do site de outra pessoa, importe \`@tupik/ui/css/base/scoped\` no lugar e ponha \`class="tk-scope"\` no elemento que envolve a região. Ela é gerada da mesma fonte que a \`base\`: o reset, a tipografia e as primitivas de layout valem só dentro de \`.tk-scope\`, com a mesma especificidade zero, e a página em volta mantém os estilos dela.

            \`\`\`js
            import '@tupik/ui/css/base/scoped'; // tokens, e reset e layout só dentro de .tk-scope
            import '@tupik/ui/css/actions';     // os grupos, como sempre
            \`\`\`

            \`\`\`html
            <div class="tk-scope" data-theme="light">
              <h2>Seu pedido</h2>
              <button class="btn btn-primary">Pagar</button>
            </div>
            \`\`\`

            O elemento \`.tk-scope\` recebe o que \`html\` e \`body\` definem numa página (box-sizing, fonte, altura de linha, cor do texto e o fundo do canvas), não as configurações da página inteira (\`text-size-adjust\`, rolagem suave, \`scroll-padding-top\`, \`min-height: 100dvh\`). Ponha \`data-theme\` ou \`data-brand\` nele para mudar o tema só da região. O \`color-scheme\` também fica na região: os tokens desta entrada não o põem em \`:root\` (isso faria o navegador ignorar o \`<meta name="color-scheme">\` da página), só \`.tk-scope\` e os temas dentro dele o recebem. As classes de layout valem nos elementos dentro de \`.tk-scope\`, não no próprio \`.tk-scope\`: ponha \`stack\` ou \`container\` num filho. Componentes e utilitários são classes e não precisam de escopo; deixe avisos e diálogos dentro da região se eles devem receber o reset.
            `,
          ),
        },
      ],
    },
    {
      id: 'first-page',
      title: l('First page', 'Primeira página'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'This skeleton is the starting point for almost every page. Archivo is recommended for text; the CSS falls back to the system font if the web font does not load.',
            'Quase toda página parte deste esqueleto. Recomendamos a fonte Archivo para o texto; se a fonte web não carregar, o CSS usa a fonte do sistema.',
          ),
        },
        {
          kind: 'code',
          lang: 'html',
          code: `
<!doctype html>
<html lang="en" data-theme="light">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>My page</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Archivo:wght@400..800&family=IBM+Plex+Mono:wght@400;500&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="${CSS}">
</head>
<body>
  <main class="section">
    <div class="container stack stack-lg">
      <div class="section-header">
        <span class="eyebrow">Scheduling</span>
        <h1 class="headline">Your bookings in one place</h1>
        <p class="lead">Clients book on their own and you get a message on your phone.</p>
      </div>
      <div class="cluster">
        <a class="btn btn-primary btn-lg" href="#">Create my calendar</a>
        <a class="btn btn-lg" href="#">See an example</a>
      </div>
    </div>
  </main>
  <script src="${JS}" defer></script>
</body>
</html>`,
          title: l('index.html', 'index.html'),
        },
        {
          kind: 'md',
          text: l('The same markup, rendered:', 'O mesmo trecho, renderizado:'),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stack stack-lg">
  <div class="section-header mb-0">
    <span class="eyebrow">Scheduling</span>
    <h2 class="headline">Your bookings in one place</h2>
    <p class="lead">Clients book on their own and you get a message on your phone.</p>
  </div>
  <div class="cluster">
    <a class="btn btn-primary btn-lg" href="#">Create my calendar</a>
    <a class="btn btn-lg" href="#">See an example</a>
  </div>
</div>`,
            `
<div class="stack stack-lg">
  <div class="section-header mb-0">
    <span class="eyebrow">Agenda</span>
    <h2 class="headline">Seus horários num lugar só</h2>
    <p class="lead">Clientes marcam sozinhos e você recebe o aviso no celular.</p>
  </div>
  <div class="cluster">
    <a class="btn btn-primary btn-lg" href="#">Criar minha agenda</a>
    <a class="btn btn-lg" href="#">Ver exemplo</a>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'three-tools',
      title: l('Three tools', 'Três ferramentas'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Every screen is built from three things, in this order of preference:

            1. **Component** when one exists: \`btn\`, \`card\`, \`table\`, \`modal\`, \`stat\`, \`hero\`. It already brings color, spacing, states and accessibility.
            2. **Layout primitive** to place things: \`container\`, \`section\`, \`stack\`, \`cluster\`, \`grid-auto\`, \`split\`.
            3. **Utility** for the last bit of fine tuning: \`mt-8\`, \`md:grid-cols-3\`, \`text-muted\`, \`hidden lg:block\`.

            If you are stacking six utilities on one element to draw a button, look for the component.
            `,
            `
            Toda tela sai da combinação de três coisas, nesta ordem de preferência:

            1. **Componente** quando existe um: \`btn\`, \`card\`, \`table\`, \`modal\`, \`stat\`, \`hero\`. Ele já traz cor, espaço, estados e acessibilidade.
            2. **Primitiva de layout** para posicionar: \`container\`, \`section\`, \`stack\`, \`cluster\`, \`grid-auto\`, \`split\`.
            3. **Utilitário** para o ajuste fino que sobra: \`mt-8\`, \`md:grid-cols-3\`, \`text-muted\`, \`hidden lg:block\`.

            Se você está empilhando seis utilitários num elemento para desenhar um botão, procure o componente.
            `,
          ),
        },
      ],
    },
    {
      id: 'optional-packages',
      title: l('Optional packages', 'Pacotes opcionais'),
      blocks: [
        {
          kind: 'md',
          text: l(
            [
              'The core package is enough for pages, forms and dashboards. Four companion packages add more, and each one is installed on its own:',
              '',
              optionalListEn,
              '',
              '```bash',
              'npm install @tupik/ui-motion @tupik/ui-charts',
              '```',
            ].join('\n'),
            [
              'O pacote principal basta para páginas, formulários e painéis. Quatro pacotes complementares ampliam o conjunto, e cada um se instala separadamente:',
              '',
              optionalListPt,
              '',
              '```bash',
              'npm install @tupik/ui-motion @tupik/ui-charts',
              '```',
            ].join('\n'),
          ),
        },
      ],
    },
    {
      id: 'ai-quick-start',
      title: l('AI quick start', 'Início rápido com IA'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Working with an AI agent? Paste this at the start of the request, then describe the screen:

            \`\`\`text
            Build this interface with Tupik UI. Read https://tupik.org/ui/llms.txt and https://tupik.org/ui/AGENTS.md first.
            Use only classes listed in https://tupik.org/ui/assets/classes.txt. Prefer components and layout primitives over utilities. No hex colors. Real Portuguese text, one primary button per area, and a check at 375px.
            \`\`\`

            The full guide for agents is in [For AI agents](/ui/docs/ai-agents/).
            `,
            `
            Vai trabalhar com um agente de IA? Cole isto no início do pedido e depois descreva a tela:

            \`\`\`text
            Monte esta interface com o Tupik UI. Leia antes https://tupik.org/ui/llms.txt e https://tupik.org/ui/AGENTS.md.
            Use só classes listadas em https://tupik.org/ui/assets/classes.txt. Prefira componentes e primitivas de layout a utilitários. Sem cores em hex. Texto real em português, um botão primário por área e conferência em 375px.
            \`\`\`

            O guia completo para agentes está em [Para agentes de IA](/ui/docs/ai-agents/).
            `,
          ),
        },
      ],
    },
    {
      id: 'next-steps',
      title: l('Next steps', 'Próximos passos'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - [Concepts](/ui/docs/concepts/): layers, tokens and themes, in five minutes.
            - [Component catalog](/ui/components/): every component live on one page, grouped by purpose.
            - [Buttons](/ui/docs/buttons/) and the other components: each one with a live example and code to copy.
            - [Design patterns](/ui/docs/design-patterns/): the rules for space, color and hierarchy.
            - [For AI agents](/ui/docs/ai-agents/): how to get good screens from an agent with Tupik UI.
            `,
            `
            - [Conceitos](/ui/docs/concepts/): camadas, tokens e temas, em 5 minutos.
            - [Catálogo de componentes](/ui/components/): todos os componentes ao vivo numa página, agrupados por função.
            - [Botões](/ui/docs/buttons/) e os demais componentes: cada um com exemplo vivo e código para copiar.
            - [Padrões de design](/ui/docs/design-patterns/): as regras de espaço, cor e hierarquia.
            - [Para agentes de IA](/ui/docs/ai-agents/): como orientar um agente a gerar boas telas com o Tupik UI.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
