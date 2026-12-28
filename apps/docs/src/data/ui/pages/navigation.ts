import { l } from '../../i18n';
import { menuDisabledSection, stepsVerticalSection } from '../state-sections';
import { comboboxFilter } from '../app-components';
import type { UiDocPage } from '../types';

/** Navegação: barra de topo, trilha, paginação, etapas e abas, com a página atual sempre marcada. */
const page: UiDocPage = {
  slug: 'navigation',
  group: 'components',
  order: 5,
  title: l('Navigation', 'Navegação'),
  description: l(
    'Top bar, breadcrumb, pagination, steps and tabs, with the current page always marked by aria-current.',
    'Barra de topo, trilha, paginação, etapas e abas, com a página atual sempre marcada por aria-current.',
  ),
  sections: [
    {
      id: 'navbar',
      title: l('Navigation bar', 'Barra de navegação'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`.navbar\` is the top bar of the site: it stays fixed while scrolling, with a translucent background. Inside it, a \`.container\` and a \`.navbar-inner\` align the brand (\`.navbar-brand\`), the links (\`.navbar-links\`) and the actions (\`.navbar-actions\`, pushed to the right).

            Each link is a \`.nav-link\`; the current page takes \`aria-current="page"\`. On narrow screens the links hide and the phone menu takes over: a \`<details class="navbar-mobile">\` with an icon button and a \`.navbar-mobile-panel\`. It works without JavaScript; \`ui.js\` only closes it when a link is tapped or Esc is pressed.

            The preview below is a full page frame, so the bar sticks as it would on a real site.
            `,
            `
            \`.navbar\` é a barra do topo do site: fica fixa ao rolar, com fundo translúcido. Dentro dela, um \`.container\` e um \`.navbar-inner\` alinham marca (\`.navbar-brand\`), links (\`.navbar-links\`) e ações (\`.navbar-actions\`, empurradas para a direita).

            Cada link é um \`.nav-link\`; a página atual leva \`aria-current="page"\`. Em telas estreitas os links somem e o menu do celular assume o lugar deles: um \`<details class="navbar-mobile">\` com um botão de ícone e um \`.navbar-mobile-panel\`. Funciona sem JavaScript; o \`ui.js\` só o fecha ao tocar em um link ou apertar Esc.

            A prévia abaixo é uma página isolada, então a barra gruda como num site de verdade.
            `,
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 220,
          html: l(
            `
<header class="navbar">
  <div class="container">
    <div class="navbar-inner">
      <a class="navbar-brand" href="#">
        <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
          <rect width="32" height="32" rx="9" fill="var(--tk-primary)"/>
          <path d="M10 11h12M16 11v11" stroke="var(--tk-on-primary)" stroke-width="3.2" stroke-linecap="round"/>
        </svg>
        Contaboa
      </a>
      <nav class="navbar-links" aria-label="Main">
        <a class="nav-link" href="#" aria-current="page">Home</a>
        <a class="nav-link" href="#">Invoices</a>
        <a class="nav-link" href="#">Customers</a>
        <a class="nav-link" href="#">Pricing</a>
      </nav>
      <div class="navbar-actions">
        <a class="btn btn-ghost btn-sm" href="#">Sign in</a>
        <a class="btn btn-primary btn-sm" href="#">Start free</a>
        <details class="navbar-mobile">
          <summary class="btn btn-ghost btn-icon" aria-label="Open menu">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
          </summary>
          <nav class="navbar-mobile-panel" aria-label="Main (phone)">
            <a class="nav-link" href="#" aria-current="page">Home</a>
            <a class="nav-link" href="#">Invoices</a>
            <a class="nav-link" href="#">Customers</a>
            <a class="nav-link" href="#">Pricing</a>
          </nav>
        </details>
      </div>
    </div>
  </div>
</header>`,
            `
<header class="navbar">
  <div class="container">
    <div class="navbar-inner">
      <a class="navbar-brand" href="#">
        <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true">
          <rect width="32" height="32" rx="9" fill="var(--tk-primary)"/>
          <path d="M10 11h12M16 11v11" stroke="var(--tk-on-primary)" stroke-width="3.2" stroke-linecap="round"/>
        </svg>
        Contaboa
      </a>
      <nav class="navbar-links" aria-label="Principal">
        <a class="nav-link" href="#" aria-current="page">Início</a>
        <a class="nav-link" href="#">Cobranças</a>
        <a class="nav-link" href="#">Clientes</a>
        <a class="nav-link" href="#">Preços</a>
      </nav>
      <div class="navbar-actions">
        <a class="btn btn-ghost btn-sm" href="#">Entrar</a>
        <a class="btn btn-primary btn-sm" href="#">Começar grátis</a>
        <details class="navbar-mobile">
          <summary class="btn btn-ghost btn-icon" aria-label="Abrir menu">
            <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
          </summary>
          <nav class="navbar-mobile-panel" aria-label="Principal (celular)">
            <a class="nav-link" href="#" aria-current="page">Início</a>
            <a class="nav-link" href="#">Cobranças</a>
            <a class="nav-link" href="#">Clientes</a>
            <a class="nav-link" href="#">Preços</a>
          </nav>
        </details>
      </div>
    </div>
  </div>
</header>`,
          ),
        },
      ],
    },
    {
      id: 'skip-link',
      title: l('Skip to content link', 'Link de pular para o conteúdo'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.skip-link` is the first element on the page. It stays hidden until it receives keyboard focus, then appears in the top-left corner. People who navigate by keyboard skip the whole bar in one step.\n\nThe target is the `id` of the main content, which needs `tabindex="-1"` to be able to receive focus.',
            '`.skip-link` é o primeiro elemento da página. Fica escondido até receber foco pelo teclado, e então aparece no canto superior esquerdo. Quem navega só com teclado pula a barra inteira de uma vez.\n\nO destino é o `id` do conteúdo principal, que precisa de `tabindex="-1"` para receber foco.',
          ),
        },
        {
          kind: 'code',
          lang: 'html',
          code: `<body>
  <a class="skip-link" href="#content">Skip to content</a>
  <header class="navbar">…</header>
  <main id="content" tabindex="-1">…</main>
</body>`,
        },
      ],
    },
    {
      id: 'breadcrumb',
      title: l('Breadcrumb', 'Trilha (breadcrumb)'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Shows where the person is inside a hierarchy: Customers, then Boa Massa, then Invoices. Use a `nav` with an `aria-label`, an ordered list and `aria-current="page"` on the last item, which is not a link. It only pays off with three levels or more.',
            'Mostra onde a pessoa está dentro de uma hierarquia: Clientes, depois Boa Massa, depois Cobranças. Use um `nav` com `aria-label`, uma lista ordenada e `aria-current="page"` no último item, que não é link. Só vale a pena com três níveis ou mais.',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<nav aria-label="Breadcrumb">
  <ol class="breadcrumb">
    <li><a href="#">Customers</a></li>
    <li><a href="#">Boa Massa Bakery</a></li>
    <li><span aria-current="page">Invoices</span></li>
  </ol>
</nav>`,
            `
<nav aria-label="Trilha de navegação">
  <ol class="breadcrumb">
    <li><a href="#">Clientes</a></li>
    <li><a href="#">Padaria Boa Massa</a></li>
    <li><span aria-current="page">Cobranças</span></li>
  </ol>
</nav>`,
          ),
        },
      ],
    },
    {
      id: 'pagination',
      title: l('Pagination', 'Paginação'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'A `.pagination` with `.page-link` items. The current page takes `aria-current="page"`; arrows at the ends disable with `aria-disabled="true"` (the link stops receiving clicks). Every arrow link needs an `aria-label`, and the list sits inside a `nav` with an `aria-label`.',
            '`.pagination` com `.page-link`. A página atual leva `aria-current="page"`; setas nas pontas ficam desabilitadas com `aria-disabled="true"` (o link deixa de receber clique). Todo link de seta precisa de `aria-label`, e a lista fica dentro de um `nav` com `aria-label`.',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<nav aria-label="Invoice pages">
  <div class="pagination">
    <a class="page-link" href="#" aria-label="Previous page" aria-disabled="true">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>
    </a>
    <a class="page-link" href="#" aria-current="page" aria-label="Page 1">1</a>
    <a class="page-link" href="#" aria-label="Page 2">2</a>
    <a class="page-link" href="#" aria-label="Page 3">3</a>
    <a class="page-link" href="#" aria-label="Next page">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
    </a>
  </div>
</nav>`,
            `
<nav aria-label="Paginação das cobranças">
  <div class="pagination">
    <a class="page-link" href="#" aria-label="Página anterior" aria-disabled="true">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>
    </a>
    <a class="page-link" href="#" aria-current="page" aria-label="Página 1">1</a>
    <a class="page-link" href="#" aria-label="Página 2">2</a>
    <a class="page-link" href="#" aria-label="Página 3">3</a>
    <a class="page-link" href="#" aria-label="Próxima página">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
    </a>
  </div>
</nav>`,
          ),
        },
      ],
    },
    {
      id: 'period',
      title: l('Period navigation', 'Navegação por período'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'A `.period-nav` holds a previous button, a `.period-nav-label` with `aria-live="polite"` and a next button, for moving one month, week or quarter at a time. It is CSS only: the application wires the two buttons and updates the label, and marks an arrow at the end with `aria-disabled="true"` or `disabled`. Use `btn btn-ghost btn-sm btn-icon` on the arrows, each with an `aria-label` naming the direction.',
            'Um `.period-nav` reúne botão anterior, rótulo `.period-nav-label` com `aria-live="polite"` e botão próximo, para andar um mês, semana ou trimestre de cada vez. É só CSS: a aplicação liga os dois botões e atualiza o rótulo, e marca com `aria-disabled="true"` ou `disabled` uma seta na ponta. Use `btn btn-ghost btn-sm btn-icon` nas setas, cada uma com `aria-label` nomeando a direção.',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<nav class="period-nav" aria-label="Report period">
  <button class="btn btn-ghost btn-sm btn-icon" type="button" aria-label="Previous period" aria-disabled="true">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>
  </button>
  <span class="period-nav-label" aria-live="polite">March 2026</span>
  <button class="btn btn-ghost btn-sm btn-icon" type="button" aria-label="Next period">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
  </button>
</nav>`,
            `
<nav class="period-nav" aria-label="Período do relatório">
  <button class="btn btn-ghost btn-sm btn-icon" type="button" aria-label="Período anterior" aria-disabled="true">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 6-6 6 6 6"/></svg>
  </button>
  <span class="period-nav-label" aria-live="polite">Março de 2026</span>
  <button class="btn btn-ghost btn-sm btn-icon" type="button" aria-label="Próximo período">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
  </button>
</nav>`,
          ),
        },
      ],
    },
    {
      id: 'tab-bar',
      title: l('Bottom tab bar', 'Barra de abas inferior'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'A `.tab-bar` holds the 3 to 5 main destinations of an application on a phone. Each `.tab-bar-item` is a link with an icon and a `.tab-bar-label`; the current one takes `aria-current="page"`. The bar sticks to the bottom in the flow, so it covers no content, and adds the safe area of the device, which needs `viewport-fit=cover` in the viewport `<meta>`. Put it last in the `.app-main`: inside `.app-shell` it goes away from 64rem up, where the sidebar shows. Outside of it, add `lg:hidden`. An item that opens a menu is a `<button>` with `aria-haspopup="dialog"` and `aria-expanded`.',
            'Uma `.tab-bar` reúne os 3 a 5 destinos principais de uma aplicação no celular. Cada `.tab-bar-item` é um link com um ícone e um `.tab-bar-label`; o atual leva `aria-current="page"`. A barra gruda na base, no fluxo, então não cobre conteúdo, e soma a área segura do aparelho, que precisa de `viewport-fit=cover` no `<meta>` de viewport. Coloque por último no `.app-main`: dentro do `.app-shell` ela some a partir de 64rem, quando a barra lateral aparece. Fora dele, acrescente `lg:hidden`. Um item que abre um menu é um `<button>` com `aria-haspopup="dialog"` e `aria-expanded`.',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<nav class="tab-bar" aria-label="Main shortcuts">
  <a class="tab-bar-item" href="#" aria-current="page">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 11 8-7 8 7v9h-5v-6H9v6H4z"/></svg>
    <span class="tab-bar-label">Home</span>
  </a>
  <a class="tab-bar-item" href="#">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>
    <span class="tab-bar-label">Schedule</span>
  </a>
  <button class="tab-bar-item" type="button" aria-haspopup="dialog" aria-expanded="false">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
    <span class="tab-bar-label">Menu</span>
  </button>
</nav>`,
            `
<nav class="tab-bar" aria-label="Atalhos principais">
  <a class="tab-bar-item" href="#" aria-current="page">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 11 8-7 8 7v9h-5v-6H9v6H4z"/></svg>
    <span class="tab-bar-label">Início</span>
  </a>
  <a class="tab-bar-item" href="#">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>
    <span class="tab-bar-label">Agenda</span>
  </a>
  <button class="tab-bar-item" type="button" aria-haspopup="dialog" aria-expanded="false">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
    <span class="tab-bar-label">Menu</span>
  </button>
</nav>`,
          ),
        },
      ],
    },
    {
      id: 'steps',
      title: l('Steps in a flow', 'Etapas de um fluxo'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'A `.steps` list with one `.step` per stage. The state comes from `data-state`: `done` (finished) and `current` (the one in progress); without the attribute, the step is still ahead. The "Step 1" label is generated by CSS (in Portuguese on pages with `lang="pt-BR"`; any other language through `--tk-step-label`); write only the stage name inside `<strong>`. Use it in sign-ups and wizards with 3 to 5 steps.',
            'Uma lista `.steps` com um `.step` por etapa. O estado vem de `data-state`: `done` (concluída) e `current` (a atual); sem atributo, é uma etapa futura. O número ("Etapa 1") é gerado pelo CSS (em português nas páginas com `lang="pt-BR"`; outro idioma por `--tk-step-label`); escreva só o nome da etapa em `<strong>`. Use em cadastros e assistentes de 3 a 5 passos.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<ol class="steps" aria-label="Sign-up progress">
  <li class="step" data-state="done"><strong>Company details</strong></li>
  <li class="step" data-state="current" aria-current="step"><strong>Plan</strong></li>
  <li class="step"><strong>Payment</strong></li>
  <li class="step"><strong>Confirmation</strong></li>
</ol>`,
            `
<ol class="steps" aria-label="Progresso do cadastro">
  <li class="step" data-state="done"><strong>Dados da empresa</strong></li>
  <li class="step" data-state="current" aria-current="step"><strong>Plano</strong></li>
  <li class="step"><strong>Pagamento</strong></li>
  <li class="step"><strong>Confirmação</strong></li>
</ol>`,
          ),
        },
      ],
    },
    {
      id: 'tabs',
      title: l('Tabs', 'Abas'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Tabs switch the content of the same screen without reloading. The markup follows the ARIA pattern: a \`data-tabs\` wrapper, a \`.tabs\` list with \`role="tablist"\`, \`.tab\` buttons with \`role="tab"\`, \`aria-selected\` and \`aria-controls\` pointing to the panel \`id\`, and panels with \`role="tabpanel"\`. Panels that are not the initial one carry \`hidden\`.

            \`ui.js\` handles the rest: it updates \`aria-selected\`, shows and hides the panels on click, and moves between tabs with the arrow keys, \`Home\` and \`End\`. Without the script, the first panel shows and the others stay hidden, so load the script.

            Use tabs for views of the same object (Summary, Invoices, History). For destinations elsewhere on the site, use links in the navbar.
            `,
            `
            Abas trocam o conteúdo da mesma tela sem recarregar. O markup segue o padrão ARIA: um wrapper \`data-tabs\`, uma lista \`.tabs\` com \`role="tablist"\`, botões \`.tab\` com \`role="tab"\`, \`aria-selected\` e \`aria-controls\` apontando para o \`id\` do painel, e painéis com \`role="tabpanel"\`. Os painéis que não são o inicial levam \`hidden\`.

            O \`ui.js\` cuida do resto: troca \`aria-selected\`, mostra e esconde os painéis ao clicar e move entre abas com as setas, \`Home\` e \`End\`. Sem o script, o primeiro painel aparece e os outros ficam escondidos, então carregue o script.

            Use abas para visões do mesmo objeto (Resumo, Cobranças, Histórico). Para destinos diferentes do site, use links na navbar.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div data-tabs>
  <div class="tabs" role="tablist" aria-label="Customer details">
    <button class="tab" role="tab" id="tab-summary" aria-selected="true" aria-controls="panel-summary" type="button">Summary</button>
    <button class="tab" role="tab" id="tab-invoices" aria-selected="false" aria-controls="panel-invoices" type="button">
      Invoices
      <span class="badge badge-warning">2</span>
    </button>
    <button class="tab" role="tab" id="tab-history" aria-selected="false" aria-controls="panel-history" type="button">History</button>
  </div>
  <div id="panel-summary" role="tabpanel" aria-labelledby="tab-summary" tabindex="0">
    <p>Boa Massa Bakery has been a customer since March 2025 and pays on time by Pix.</p>
  </div>
  <div id="panel-invoices" role="tabpanel" aria-labelledby="tab-invoices" tabindex="0" hidden>
    <p>Two open invoices: $149.90 (due in 5 days) and $89.00 (due in 12 days).</p>
  </div>
  <div id="panel-history" role="tabpanel" aria-labelledby="tab-history" tabindex="0" hidden>
    <p>Last data update: October 14, by Ana Lima.</p>
  </div>
</div>`,
            `
<div data-tabs>
  <div class="tabs" role="tablist" aria-label="Detalhes do cliente">
    <button class="tab" role="tab" id="aba-resumo" aria-selected="true" aria-controls="painel-resumo" type="button">Resumo</button>
    <button class="tab" role="tab" id="aba-cobrancas" aria-selected="false" aria-controls="painel-cobrancas" type="button">
      Cobranças
      <span class="badge badge-warning">2</span>
    </button>
    <button class="tab" role="tab" id="aba-historico" aria-selected="false" aria-controls="painel-historico" type="button">Histórico</button>
  </div>
  <div id="painel-resumo" role="tabpanel" aria-labelledby="aba-resumo" tabindex="0">
    <p>Padaria Boa Massa é cliente desde março de 2025 e paga em dia pelo Pix.</p>
  </div>
  <div id="painel-cobrancas" role="tabpanel" aria-labelledby="aba-cobrancas" tabindex="0" hidden>
    <p>Duas cobranças em aberto: R$ 149,90 (vence em 5 dias) e R$ 89,00 (vence em 12 dias).</p>
  </div>
  <div id="painel-historico" role="tabpanel" aria-labelledby="aba-historico" tabindex="0" hidden>
    <p>Última atualização de dados: 14 de outubro, por Ana Lima.</p>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'pill-tabs',
      title: l('Pill tabs', 'Abas em pílulas'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.tabs-pills` swaps the underline for a segmented control, good for switching the view or period of a panel (Monthly and Yearly, List and Calendar). Same markup and same behavior as regular tabs. Keep 2 to 4 options.',
            '`.tabs-pills` troca o sublinhado por um controle segmentado, bom para trocar a visão ou o período de um painel (Mensal e Anual, Lista e Calendário). Mesmo markup e mesmo comportamento das abas comuns. Mantenha de 2 a 4 opções.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div data-tabs>
  <div class="tabs tabs-pills" role="tablist" aria-label="Report period">
    <button class="tab" role="tab" id="per-monthly" aria-selected="true" aria-controls="per-panel-monthly" type="button">Monthly</button>
    <button class="tab" role="tab" id="per-yearly" aria-selected="false" aria-controls="per-panel-yearly" type="button">Yearly</button>
  </div>
  <div id="per-panel-monthly" role="tabpanel" aria-labelledby="per-monthly" tabindex="0">
    <p>November revenue: $8,420.00.</p>
  </div>
  <div id="per-panel-yearly" role="tabpanel" aria-labelledby="per-yearly" tabindex="0" hidden>
    <p>2026 revenue so far: $71,980.00.</p>
  </div>
</div>`,
            `
<div data-tabs>
  <div class="tabs tabs-pills" role="tablist" aria-label="Período do relatório">
    <button class="tab" role="tab" id="per-mensal" aria-selected="true" aria-controls="per-painel-mensal" type="button">Mensal</button>
    <button class="tab" role="tab" id="per-anual" aria-selected="false" aria-controls="per-painel-anual" type="button">Anual</button>
  </div>
  <div id="per-painel-mensal" role="tabpanel" aria-labelledby="per-mensal" tabindex="0">
    <p>Receita de novembro: R$ 8.420,00.</p>
  </div>
  <div id="per-painel-anual" role="tabpanel" aria-labelledby="per-anual" tabindex="0" hidden>
    <p>Receita de 2026 até agora: R$ 71.980,00.</p>
  </div>
</div>`,
          ),
        },
      ],
    },
    stepsVerticalSection,
    menuDisabledSection,
    {
      id: 'combobox',
      title: l('Combobox', 'Combobox'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            A \`[data-combobox]\` is a text field with suggestions: an \`input[role="combobox"]\` and a \`role="listbox"\` of \`role="option"\` items. The arrow keys open the list and move through it, Enter chooses and Escape closes. Choosing fires \`input\` and \`change\` on the field.

            With \`data-combobox-filter\`, the list opens and shrinks as people type, ignoring accents, and \`data-keywords\` adds words that find an option. Leave the attribute out when your application decides what to show, such as a search on the server.
            `,
            `
            Um \`[data-combobox]\` é um campo de texto com sugestões: um \`input[role="combobox"]\` e um \`role="listbox"\` de itens \`role="option"\`. As setas abrem a lista e andam por ela, Enter escolhe e Esc fecha. Escolher dispara \`input\` e \`change\` no campo.

            Com \`data-combobox-filter\`, a lista abre e encolhe enquanto se digita, ignorando acentos. \`data-keywords\` acrescenta palavras que também levam a uma opção. Omita o atributo quando a sua aplicação decide o que mostrar, como numa busca no servidor.
            `,
          ),
        },
        { kind: 'example', layout: 'block', html: l(comboboxFilter('en', 'cb-city'), comboboxFilter('pt', 'cb-city')) },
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
            - Always mark the current page with \`aria-current="page"\` (links, breadcrumb, pagination). Do not use a class such as \`active\`; the style comes from the attribute.
            - Each \`nav\` on the page has a different \`aria-label\` ("Main", "Breadcrumb", "Pagination").
            - The navbar has at most 5 or 6 links. The main action goes in \`.navbar-actions\` as a \`btn-primary\`, and there is only one.
            - Repeat the navbar links in the phone panel (\`.navbar-mobile-panel\`) in the same order.
            - Put \`.skip-link\` as the first element of the \`body\` on every page with a navbar.
            - Tabs: \`role="tablist"\`, \`role="tab"\`, \`role="tabpanel"\`, \`aria-selected\`, \`aria-controls\` and \`aria-labelledby\` always together; only one tab with \`aria-selected="true"\`; inactive panels with \`hidden\`.
            - A tab name is one or two words ("Invoices", not "See your invoices"). Do not hide the main action inside a secondary tab.
            - Arrow buttons in pagination and icon-only links need an \`aria-label\`.
            - Use \`.steps\` for flows with a fixed order and \`aria-current="step"\` on the current step. Do not use it for free navigation.
            `,
            `
            - Marque sempre a página atual com \`aria-current="page"\` (links, trilha, paginação). Não use classe como \`active\`; o estilo vem do atributo.
            - Cada \`nav\` da página tem um \`aria-label\` diferente ("Principal", "Trilha de navegação", "Paginação").
            - A navbar tem no máximo 5 ou 6 links. Ação principal vai em \`.navbar-actions\` como \`btn-primary\`, uma só.
            - Repita os links da navbar no painel do celular (\`.navbar-mobile-panel\`) na mesma ordem.
            - Coloque \`.skip-link\` como primeiro elemento do \`body\` em toda página com navbar.
            - Abas: \`role="tablist"\`, \`role="tab"\`, \`role="tabpanel"\`, \`aria-selected\`, \`aria-controls\` e \`aria-labelledby\` sempre juntos; só uma aba com \`aria-selected="true"\`; painéis inativos com \`hidden\`.
            - Nome da aba é uma palavra ou duas ("Cobranças", não "Veja suas cobranças"). Não esconda a ação principal numa aba secundária.
            - Botões de seta na paginação e links só de ícone precisam de \`aria-label\`.
            - Use \`.steps\` para fluxos com ordem fixa e, na etapa atual, \`aria-current="step"\`. Não use para navegação livre.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
