import { l } from '../../i18n';
import { resizable, resizableVertical } from '../app-components';
import { icons } from '../snippets';
import { t, type UiCatalogEntry } from './types';

/** Layout: casca do app e primitivas de disposição. Os blocos de exemplo são cartões pequenos, para a disposição aparecer. */

const brandMark = '<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect width="32" height="32" rx="9" fill="var(--tk-primary)"/><path d="M10 11h12M16 11v11" stroke="var(--tk-on-primary)" stroke-width="3.2" stroke-linecap="round"/></svg>';

const entries: readonly UiCatalogEntry[] = [
  {
    id: 'app-shell',
    name: l('App shell, sidebar, topbar and page header', 'Casca do app, barra lateral, topo e cabeçalho de página'),
    text: l('The frame of an app: a sidebar with the current page, a top bar and the page header with its actions.', 'A moldura de um app: uma barra lateral com a página atual, uma barra superior e o cabeçalho da página com suas ações.'),
    covers: ['app-shell', 'sidebar', 'topbar', 'page-header'],
    section: 'shell',
    size: 'full',
    layout: 'block',
    // A casca ocupa a altura da janela: aqui ela recebe 20rem, e o topo e a lateral deixam de ser fixos.
    html: (lang) => `
<div class="app-shell" style="--shell-h: 20rem; height: 20rem; overflow: hidden">
  <aside class="sidebar" aria-label="${t(lang, 'App navigation', 'Navegação do app')}" style="position: relative">
    <a class="sidebar-brand" href="#c-app-shell">${brandMark}${t(lang, 'Billing', 'Cobranças')}</a>
    <nav class="sidebar-section" aria-label="${t(lang, 'Main', 'Principal')}">
      <a class="sidebar-link" href="#c-app-shell" aria-current="page">${icons.home}${t(lang, 'Home', 'Início')}</a>
      <a class="sidebar-link" href="#c-app-shell">${icons.card}${t(lang, 'Invoices', 'Cobranças')}<span class="badge">38</span></a>
      <a class="sidebar-link" href="#c-app-shell">${icons.users}${t(lang, 'Customers', 'Clientes')}</a>
    </nav>
  </aside>
  <div class="app-main">
    <header class="topbar" style="position: relative">
      <button class="btn btn-ghost btn-icon topbar-mobile-only" type="button" aria-label="${t(lang, 'Open menu', 'Abrir menu')}">${icons.menu}</button>
      <div class="cluster ml-auto">
        <button class="btn btn-ghost btn-icon" type="button" aria-label="${t(lang, 'Notifications', 'Notificações')}">${icons.bell}</button>
        <span class="badge badge-success badge-dot">${t(lang, 'Synced', 'Sincronizado')}</span>
      </div>
    </header>
    <div class="app-content" style="padding: 1rem">
      <div class="page-header" style="margin-bottom: 1rem">
        <div>
          <h3 class="page-title">${t(lang, 'Invoices', 'Cobranças')}</h3>
          <p class="page-description">${t(lang, '38 open, 3 due today', '38 em aberto, 3 vencem hoje')}</p>
        </div>
        <div class="page-actions">
          <button class="btn btn-sm" type="button">${icons.download}${t(lang, 'Export', 'Exportar')}</button>
          <button class="btn btn-primary btn-sm" type="button">${icons.plus}${t(lang, 'New invoice', 'Nova cobrança')}</button>
        </div>
      </div>
      <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">${t(lang, 'Studio Lume paid $1,200.00 today.', 'Studio Lume pagou R$ 1.200,00 hoje.')}</div>
    </div>
  </div>
</div>`,
  },
  {
    id: 'stack-cluster',
    name: l('Stack and cluster', 'Pilha e fileira'),
    text: l('A stack puts the children in a column with one gap. A cluster wraps them in a row.', 'Uma pilha dispõe os filhos numa coluna com um único espaçamento. Uma fileira os quebra em linhas.'),
    covers: ['stack', 'cluster'],
    section: 'stack',
    size: 'wide',
    html: (lang) => `
<div class="stack stack-sm" style="width: 12rem">
  <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">${t(lang, 'Title', 'Título')}</div>
  <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">${t(lang, 'Description', 'Descrição')}</div>
  <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">${t(lang, 'Actions', 'Ações')}</div>
</div>
<div class="cluster" style="max-width: 16rem">
  <span class="badge">Pix</span>
  <span class="badge">${t(lang, 'Bank slip', 'Boleto')}</span>
  <span class="badge">${t(lang, 'Card', 'Cartão')}</span>
  <button class="btn btn-sm" type="button">${t(lang, 'Filter', 'Filtrar')}</button>
</div>`,
  },
  {
    id: 'container-section',
    name: l('Container and section', 'Container e seção'),
    text: l('The container keeps the content at a reading width. The section gives the band its vertical rhythm.', 'O container mantém o conteúdo numa largura de leitura. A seção dá à faixa o seu ritmo vertical.'),
    covers: ['container', 'section'],
    section: 'container-section',
    size: 'wide',
    layout: 'block',
    html: (lang) => `
<section class="section section-sm section-muted">
  <div class="container container-narrow">
    <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">${t(lang, 'Centered at a reading width, inside a muted band.', 'Centralizado numa largura de leitura, dentro de uma faixa sutil.')}</div>
  </div>
</section>`,
  },
  {
    id: 'center-cover',
    name: l('Center and cover', 'Centro e tela cheia'),
    text: l('Center puts one block in the middle of its box. Cover fills a screen-high area with its content centered.', 'Center põe um bloco no meio da caixa. Cover preenche uma área da altura da tela com o conteúdo centralizado.'),
    covers: ['center', 'cover'],
    section: 'other-primitives',
    size: 'md',
    layout: 'block',
    // Em vez da altura da janela, o cover recebe 9rem para caber na prévia.
    html: (lang) => `
<div class="cover" style="min-height: 9rem">
  <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">${t(lang, 'Sign-in screen', 'Tela de entrada')}</div>
</div>
<div class="center" style="min-height: 4rem">
  <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">${t(lang, 'Centered block', 'Bloco centralizado')}</div>
</div>`,
  },
  {
    id: 'frame',
    name: l('Frame', 'Moldura'),
    text: l('A box with a fixed proportion that crops the media inside it, so the layout does not jump while it loads.', 'Uma caixa com proporção fixa que recorta a mídia dentro dela, para o layout não pular enquanto carrega.'),
    covers: ['frame'],
    size: 'md',
    layout: 'block',
    html: (lang) => `
<div class="frame" style="--ratio: 16 / 7">
  <svg style="width: 100%; height: 100%" viewBox="0 0 320 140" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${t(lang, 'Banner placeholder', 'Espaço reservado do banner')}">
    <rect width="320" height="140" style="fill: var(--tk-surface-3)"/>
    <path d="M0 110 90 60l60 35 70-45 100 60v20H0Z" style="fill: var(--tk-border-strong)"/>
  </svg>
</div>
<p class="text-sm text-muted">${t(lang, 'The image is cropped to the 16 by 7 ratio, not stretched.', 'A imagem é recortada na proporção 16 por 7, sem ser esticada.')}</p>`,
  },
  {
    id: 'grid-reel',
    name: l('Auto grid and reel', 'Grade automática e carrossel'),
    text: l('The grid fits as many equal columns as the width allows. The reel scrolls sideways with snap.', 'A grade acomoda o máximo de colunas iguais que a largura permitir. O carrossel rola na horizontal, com snap.'),
    covers: ['grid-auto', 'reel'],
    section: 'grid-auto',
    size: 'wide',
    layout: 'block',
    html: (lang) => `
<div class="grid-auto" style="--min: 9rem">
  <div class="card p-3"><p class="text-sm font-medium">${t(lang, 'Paid', 'Pagas')}</p><p class="text-xs text-subtle">${t(lang, '24 invoices', '24 cobranças')}</p></div>
  <div class="card p-3"><p class="text-sm font-medium">${t(lang, 'Due', 'A vencer')}</p><p class="text-xs text-subtle">${t(lang, '9 invoices', '9 cobranças')}</p></div>
  <div class="card p-3"><p class="text-sm font-medium">${t(lang, 'Overdue', 'Vencidas')}</p><p class="text-xs text-subtle">${t(lang, '5 invoices', '5 cobranças')}</p></div>
</div>
<div class="reel" style="--item: 9rem" role="region" tabindex="0" aria-label="${t(lang, 'Recent customers', 'Clientes recentes')}">
  <div class="card p-3"><p class="text-sm font-medium">Studio Lume</p><p class="text-xs text-subtle">R$ 1.200,00</p></div>
  <div class="card p-3"><p class="text-sm font-medium">Casa Verde</p><p class="text-xs text-subtle">R$ 680,00</p></div>
  <div class="card p-3"><p class="text-sm font-medium">Boa Massa</p><p class="text-xs text-subtle">R$ 149,90</p></div>
  <div class="card p-3"><p class="text-sm font-medium">Atelier Ponto</p><p class="text-xs text-subtle">R$ 320,00</p></div>
  <div class="card p-3"><p class="text-sm font-medium">Oficina Norte</p><p class="text-xs text-subtle">R$ 89,00</p></div>
</div>`,
  },
  {
    id: 'split-with-sidebar',
    name: l('Split and content with sidebar', 'Divisão e conteúdo com barra lateral'),
    text: l('Two columns from the medium breakpoint, and a fixed side column next to the content from the large one.', 'Duas colunas a partir do breakpoint médio, e uma coluna lateral fixa ao lado do conteúdo a partir do grande.'),
    size: 'full',
    covers: ['split', 'with-sidebar'],
    section: 'split',
    layout: 'block',
    html: (lang) => `
<div class="split split-sidebar">
  <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">${t(lang, 'Form: customer, items and due date', 'Formulário: cliente, itens e vencimento')}</div>
  <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">${t(lang, 'Summary: total and payment', 'Resumo: total e pagamento')}</div>
</div>
<div class="with-sidebar" style="--sidebar: 9rem">
  <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">${t(lang, 'Settings menu', 'Menu de configurações')}</div>
  <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">${t(lang, 'Main content of the page', 'Conteúdo principal da página')}</div>
</div>`,
  },
  {
    id: 'sticky-top',
    name: l('Sticky top', 'Fixo no topo'),
    text: l('A header that stays at the top while its own scrolling area moves. Here the area is the box, not the page.', 'Um cabeçalho que fica no topo enquanto a própria área de rolagem se move. Aqui a área é a caixa, não a página.'),
    covers: ['sticky-top'],
    size: 'md',
    layout: 'block',
    html: (lang) => `
<div style="max-height: 12rem; overflow: auto" role="region" tabindex="0" aria-label="${t(lang, 'Scrollable list', 'Lista com rolagem')}">
  <div class="sticky-top card p-3">
    <p class="text-sm font-medium">${t(lang, 'Invoices (12)', 'Cobranças (12)')}</p>
  </div>
  <div class="stack stack-xs" style="padding-top: 0.5rem">
    <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">#0001 · Studio Lume</div>
    <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">#0002 · Casa Verde</div>
    <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">#0003 · Boa Massa</div>
    <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">#0004 · Atelier Ponto</div>
    <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">#0005 · Oficina Norte</div>
    <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">#0006 · Padaria Sol</div>
    <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">#0007 · Clínica Vale</div>
    <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">#0008 · Loja Aurora</div>
    <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">#0009 · Studio Mar</div>
    <div class="bg-primary-soft border border-primary rounded-lg p-3 text-sm">#0010 · Ateliê Lua</div>
  </div>
</div>`,
  },
  {
    id: 'resizable',
    name: l('Resizable panels', 'Painéis redimensionáveis'),
    text: l('Drag the divider or use the arrow keys. On a phone the panels stack.', 'Arraste o divisor ou use as setas. No celular, os painéis ficam um sobre o outro.'),
    covers: ['resizable'],
    section: 'overview',
    size: 'wide',
    layout: 'block',
    html: (lang) => resizable(lang, 'cat-resizable-list'),
  },
  {
    id: 'resizable-vertical',
    name: l('Panels one above the other', 'Painéis um sobre o outro'),
    text: l('The same divider in a column, inside a fixed height.', 'O mesmo divisor em coluna, dentro de uma altura fixa.'),
    covers: ['resizable'],
    section: 'vertical',
    layout: 'block',
    html: (lang) => resizableVertical(lang, 'cat-resizable-message'),
  },
];

export default entries;
