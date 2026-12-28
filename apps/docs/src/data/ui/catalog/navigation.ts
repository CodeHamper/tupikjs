import { l } from '../../i18n';
import { tree, treeLinks } from '../app-components';
import { icon, icons } from '../snippets';
import { t, type UiCatalogEntry } from './types';

/** Navegação: barra, abas, trilha, paginação, etapas, link de pular e menu. Os exemplos são estáticos ou usam o ui.js. */

const arrowLeft = icon('<path d="m15 6-6 6 6 6"/>');
const arrowRight = icon('<path d="m9 6 6 6-6 6"/>');
const brandMark = '<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect width="32" height="32" rx="9" fill="var(--tk-primary)"/><path d="M10 11h12M16 11v11" stroke="var(--tk-on-primary)" stroke-width="3.2" stroke-linecap="round"/></svg>';

const entries: readonly UiCatalogEntry[] = [
  {
    id: 'navbar',
    name: l('Navbar', 'Barra de navegação'),
    text: l('A compact top bar with brand, links and actions. The phone menu takes over on narrow bars.', 'Uma barra de topo compacta, com marca, links e ações. O menu do celular substitui os links em barras estreitas.'),
    covers: ['navbar'],
    section: 'navbar',
    size: 'full',
    layout: 'block',
    // Dentro do palco a barra fica no fluxo: sem sticky, e com a altura reduzida.
    html: (lang) => `
<header class="navbar" style="position: relative; --navbar-h: 3.25rem">
  <div class="container">
    <div class="navbar-inner">
      <a class="navbar-brand" href="#c-navbar">${brandMark}${t(lang, 'Billing', 'Cobranças')}</a>
      <nav class="navbar-links" aria-label="${t(lang, 'Main', 'Principal')}">
        <a class="nav-link" href="#c-navbar" aria-current="page">${t(lang, 'Home', 'Início')}</a>
        <a class="nav-link" href="#c-navbar">${t(lang, 'Invoices', 'Cobranças')}</a>
        <a class="nav-link" href="#c-navbar">${t(lang, 'Customers', 'Clientes')}</a>
        <a class="nav-link" href="#c-navbar">${t(lang, 'Reports', 'Relatórios')}</a>
      </nav>
      <div class="navbar-actions">
        <a class="btn btn-ghost btn-sm hidden sm:inline-flex" href="#c-navbar">${t(lang, 'Sign in', 'Entrar')}</a>
        <a class="btn btn-primary btn-sm" href="#c-navbar">${t(lang, 'New invoice', 'Nova cobrança')}</a>
        <details class="navbar-mobile">
          <summary class="btn btn-ghost btn-icon" aria-label="${t(lang, 'Open menu', 'Abrir menu')}">${icons.menu}</summary>
          <nav class="navbar-mobile-panel" aria-label="${t(lang, 'Main (phone)', 'Principal (celular)')}">
            <a class="nav-link" href="#c-navbar" aria-current="page">${t(lang, 'Home', 'Início')}</a>
            <a class="nav-link" href="#c-navbar">${t(lang, 'Invoices', 'Cobranças')}</a>
            <a class="nav-link" href="#c-navbar">${t(lang, 'Customers', 'Clientes')}</a>
            <a class="nav-link" href="#c-navbar">${t(lang, 'Reports', 'Relatórios')}</a>
          </nav>
        </details>
      </div>
    </div>
  </div>
</header>`,
  },
  {
    id: 'tabs',
    name: l('Tabs', 'Abas'),
    text: l('Switch the views of one object without reloading. Arrow keys move between tabs.', 'Troca as visões de um mesmo objeto sem recarregar a página. As setas passam de uma aba para outra.'),
    covers: ['tabs'],
    section: 'tabs',
    size: 'wide',
    layout: 'block',
    html: (lang) => `
<div data-tabs>
  <div class="tabs" role="tablist" aria-label="${t(lang, 'Customer details', 'Detalhes do cliente')}">
    <button class="tab" role="tab" id="cat-tabs-summary" aria-selected="true" aria-controls="cat-tabs-panel-summary" type="button">${t(lang, 'Summary', 'Resumo')}</button>
    <button class="tab" role="tab" id="cat-tabs-invoices" aria-selected="false" aria-controls="cat-tabs-panel-invoices" type="button">
      ${t(lang, 'Invoices', 'Cobranças')}
      <span class="badge badge-warning">2</span>
    </button>
    <button class="tab" role="tab" id="cat-tabs-history" aria-selected="false" aria-controls="cat-tabs-panel-history" type="button">${t(lang, 'History', 'Histórico')}</button>
  </div>
  <div id="cat-tabs-panel-summary" role="tabpanel" aria-labelledby="cat-tabs-summary" tabindex="0">
    <p class="text-sm">${t(lang, 'Customer since March 2025, pays on time by Pix.', 'Cliente desde março de 2025, paga em dia pelo Pix.')}</p>
  </div>
  <div id="cat-tabs-panel-invoices" role="tabpanel" aria-labelledby="cat-tabs-invoices" tabindex="0" hidden>
    <p class="text-sm">${t(lang, 'Two open invoices: $149.90 due in 5 days and $89.00 due in 12 days.', 'Duas cobranças em aberto: R$ 149,90 vence em 5 dias e R$ 89,00 vence em 12 dias.')}</p>
  </div>
  <div id="cat-tabs-panel-history" role="tabpanel" aria-labelledby="cat-tabs-history" tabindex="0" hidden>
    <p class="text-sm">${t(lang, 'Last data update on October 14, by Ana Lima.', 'Última atualização dos dados em 14 de outubro, por Ana Lima.')}</p>
  </div>
</div>`,
  },
  {
    id: 'tabs-pills',
    name: l('Tab styles', 'Estilos de aba'),
    text: l('The pill form turns the tabs into a segmented control, for a period or a view of the same panel.', 'A forma de pílula transforma as abas em controle segmentado, para um período ou uma visão do mesmo painel.'),
    covers: ['tabs'],
    section: 'pill-tabs',
    size: 'wide',
    layout: 'block',
    html: (lang) => `
<div data-tabs>
  <div class="tabs tabs-pills" role="tablist" aria-label="${t(lang, 'Report period', 'Período do relatório')}">
    <button class="tab" role="tab" id="cat-tabs-pills-monthly" aria-selected="true" aria-controls="cat-tabs-pills-panel-monthly" type="button">${t(lang, 'Monthly', 'Mensal')}</button>
    <button class="tab" role="tab" id="cat-tabs-pills-yearly" aria-selected="false" aria-controls="cat-tabs-pills-panel-yearly" type="button">${t(lang, 'Yearly', 'Anual')}</button>
  </div>
  <div id="cat-tabs-pills-panel-monthly" role="tabpanel" aria-labelledby="cat-tabs-pills-monthly" tabindex="0">
    <p class="text-sm">${t(lang, 'November revenue: $8,420.00.', 'Receita de novembro: R$ 8.420,00.')}</p>
  </div>
  <div id="cat-tabs-pills-panel-yearly" role="tabpanel" aria-labelledby="cat-tabs-pills-yearly" tabindex="0" hidden>
    <p class="text-sm">${t(lang, '2026 revenue so far: $71,980.00.', 'Receita de 2026 até agora: R$ 71.980,00.')}</p>
  </div>
</div>`,
  },
  {
    id: 'breadcrumb',
    name: l('Breadcrumb', 'Trilha'),
    text: l('The path to the current page. The last item is text, not a link.', 'O caminho até a página atual. O último item é texto, não link.'),
    covers: ['breadcrumb'],
    section: 'breadcrumb',
    html: (lang) => `
<nav aria-label="${t(lang, 'Breadcrumb', 'Trilha de navegação')}">
  <ol class="breadcrumb">
    <li><a href="#c-breadcrumb">${t(lang, 'Customers', 'Clientes')}</a></li>
    <li><a href="#c-breadcrumb">${t(lang, 'Boa Massa Bakery', 'Padaria Boa Massa')}</a></li>
    <li><span aria-current="page">${t(lang, 'Invoices', 'Cobranças')}</span></li>
  </ol>
</nav>`,
  },
  {
    id: 'pagination',
    name: l('Pagination', 'Paginação'),
    text: l('Page links with the current page marked and the arrow at the start disabled.', 'Links de página com a página atual marcada e a seta anterior desabilitada.'),
    covers: ['pagination'],
    section: 'pagination',
    states: ['aria-current="page"', 'aria-disabled="true"'],
    html: (lang) => `
<nav aria-label="${t(lang, 'Invoice pages', 'Páginas das cobranças')}">
  <div class="pagination">
    <a class="page-link" href="#c-pagination" aria-label="${t(lang, 'Previous page', 'Página anterior')}" aria-disabled="true">${arrowLeft}</a>
    <a class="page-link" href="#c-pagination" aria-current="page" aria-label="${t(lang, 'Page 1', 'Página 1')}">1</a>
    <a class="page-link" href="#c-pagination" aria-label="${t(lang, 'Page 2', 'Página 2')}">2</a>
    <a class="page-link" href="#c-pagination" aria-label="${t(lang, 'Page 3', 'Página 3')}">3</a>
    <a class="page-link" href="#c-pagination" aria-label="${t(lang, 'Next page', 'Próxima página')}">${arrowRight}</a>
  </div>
</nav>`,
  },
  {
    id: 'period-nav',
    name: l('Period navigation', 'Navegação por período'),
    text: l('Previous and next buttons around the current period; the application wires the buttons and updates the live label.', 'Botões de anterior e próximo em volta do período atual; a aplicação liga os botões e atualiza o rótulo ao vivo.'),
    covers: ['period-nav'],
    section: 'period',
    layout: 'block',
    states: ['aria-disabled="true"'],
    html: (lang) => `
<nav class="period-nav" aria-label="${t(lang, 'Report period', 'Período do relatório')}">
  <button class="btn btn-ghost btn-sm btn-icon" type="button" aria-label="${t(lang, 'Previous period', 'Período anterior')}" aria-disabled="true">${arrowLeft}</button>
  <span class="period-nav-label" aria-live="polite">${t(lang, 'March 2026', 'Março de 2026')}</span>
  <button class="btn btn-ghost btn-sm btn-icon" type="button" aria-label="${t(lang, 'Next period', 'Próximo período')}">${arrowRight}</button>
</nav>`,
  },
  {
    id: 'tab-bar',
    name: l('Tab bar', 'Barra de abas inferior'),
    text: l('The main destinations of an app at the bottom of a phone screen; inside the app shell it gives way to the sidebar on wide screens.', 'Os destinos principais de um app na base da tela do celular; dentro da casca do app ela dá lugar à barra lateral em telas largas.'),
    covers: ['tab-bar'],
    section: 'tab-bar',
    layout: 'block',
    states: ['aria-current="page"'],
    html: (lang) => `
<nav class="tab-bar" aria-label="${t(lang, 'Main shortcuts', 'Atalhos principais')}">
  <a class="tab-bar-item" href="#c-tab-bar" aria-current="page">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="m4 11 8-7 8 7v9h-5v-6H9v6H4z"/></svg>
    <span class="tab-bar-label">${t(lang, 'Home', 'Início')}</span>
  </a>
  <a class="tab-bar-item" href="#c-tab-bar">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>
    <span class="tab-bar-label">${t(lang, 'Schedule', 'Agenda')}</span>
  </a>
  <button class="tab-bar-item" type="button" aria-haspopup="dialog" aria-expanded="false">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
    <span class="tab-bar-label">Menu</span>
  </button>
</nav>`,
  },
  {
    id: 'steps',
    name: l('Steps', 'Etapas'),
    text: l('A fixed order with the finished, the current and the upcoming stages.', 'Uma ordem fixa, com as etapas concluídas, a atual e as próximas.'),
    covers: ['steps'],
    section: 'steps',
    states: ['data-state="done"', 'data-state="current"'],
    layout: 'block',
    html: (lang) => `
<ol class="steps" aria-label="${t(lang, 'Sign-up progress', 'Progresso do cadastro')}">
  <li class="step" data-state="done"><strong>${t(lang, 'Company', 'Empresa')}</strong></li>
  <li class="step" data-state="current" aria-current="step"><strong>${t(lang, 'Plan', 'Plano')}</strong></li>
  <li class="step"><strong>${t(lang, 'Payment', 'Pagamento')}</strong></li>
  <li class="step"><strong>${t(lang, 'Confirmation', 'Confirmação')}</strong></li>
</ol>`,
  },
  {
    id: 'skip-link',
    name: l('Skip link', 'Link de pular'),
    text: l('Lets keyboard users jump over the navbar straight to the main content.', 'Deixa quem usa teclado pular a barra de navegação e ir direto ao conteúdo principal.'),
    covers: ['skip-link'],
    section: 'skip-link',
    layout: 'block',
    // Dentro da prévia o link fica no fluxo, sem o deslocamento que o tira da tela até o foco.
    html: (lang) => `
<div class="stack">
  <a class="skip-link" href="#c-skip-link" style="position: relative; top: 0; left: 0; z-index: auto; translate: 0 0">${t(lang, 'Skip to content', 'Pular para o conteúdo')}</a>
  <p class="text-sm text-muted">${t(lang, 'On a real page this link stays hidden until the first Tab press, then it appears in the top-left corner. Here it is shown in place.', 'Numa página de verdade este link fica escondido até a primeira tecla Tab, e então aparece no canto superior esquerdo. Aqui ele aparece no lugar.')}</p>
</div>`,
  },
  {
    id: 'menu-button',
    name: l('Menu button', 'Botão de menu'),
    text: l('An action menu opened from a button. Unavailable items stay visible and dimmed.', 'Um menu de ações aberto por um botão. Itens indisponíveis ficam visíveis e esmaecidos.'),
    covers: ['menu-button'],
    section: 'menu-disabled',
    states: ['aria-disabled'],
    layout: 'block',
    html: (lang) => `
<div class="cluster items-start" style="min-height: 10rem">
  <div data-menu>
    <button class="btn" type="button" data-menu-button aria-haspopup="menu" aria-expanded="false">${t(lang, 'Invoice actions', 'Ações da cobrança')}</button>
    <div role="menu" aria-label="${t(lang, 'Invoice actions', 'Ações da cobrança')}" hidden>
      <button type="button" role="menuitem">${t(lang, 'Duplicate', 'Duplicar')}</button>
      <button type="button" role="menuitem">${t(lang, 'Send reminder', 'Enviar lembrete')}</button>
      <button type="button" role="menuitem" aria-disabled="true">${t(lang, 'Refund (not paid yet)', 'Estornar (ainda não paga)')}</button>
    </div>
  </div>
  <div data-menu>
    <button class="btn btn-ghost btn-icon" type="button" data-menu-button aria-haspopup="menu" aria-expanded="false" aria-label="${t(lang, 'More options', 'Mais opções')}">${icons.dots}</button>
    <div role="menu" aria-label="${t(lang, 'More options', 'Mais opções')}" hidden>
      <button type="button" role="menuitem">${t(lang, 'Edit', 'Editar')}</button>
      <button type="button" role="menuitem">${t(lang, 'Archive', 'Arquivar')}</button>
    </div>
  </div>
</div>`,
  },
  {
    id: 'tree',
    name: l('Tree', 'Árvore'),
    text: l('Folders that open and collapse. Arrows walk through them and letters find a name.', 'Pastas que abrem e recolhem. As setas navegam por elas, e digitar letras localiza um nome.'),
    covers: ['tree'],
    section: 'overview',
    layout: 'block',
    states: ['aria-selected="true"', 'aria-disabled="true"'],
    html: (lang) => tree(lang),
  },
  {
    id: 'tree-links',
    name: l('Tree of links', 'Árvore de links'),
    text: l('Topics of a help center, with the current page marked.', 'Assuntos de uma central de ajuda, com a página atual marcada.'),
    covers: ['tree'],
    section: 'links',
    layout: 'block',
    states: ['aria-current="page"'],
    html: (lang) => treeLinks(lang, '#c-tree-links'),
  },
];

export default entries;
