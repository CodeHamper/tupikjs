import { icon, icons, type Lang } from './snippets';

/**
 * Exemplos dos componentes de aplicação (data, paleta de comandos, folha, árvore, painéis, carrossel e carregamento), usados pela
 * página de documentação de cada um e pelo catálogo visual. `id` é o prefixo dos ids, para o exemplo poder aparecer
 * nas duas páginas; `href` é o destino dos links de demonstração.
 */

const t = (lang: Lang, en: string, pt: string): string => (lang === 'en' ? en : pt);

const closeIcon = icon('<path d="M6 6l12 12M18 6 6 18"/>');
const folderIcon = icon('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>');
const fileIcon = icon('<path d="M6 3h8l4 4v14H6V3Z"/><path d="M14 3v4h4"/>');
const arrowLeft = icon('<path d="m15 6-6 6 6 6"/>');
const arrowRight = icon('<path d="m9 6 6 6-6 6"/>');

/** Estado de carregamento: a região, a linha e a atualização de um conteúdo que já está na tela. */
export const loadingRegion = (lang: Lang): string => `
<div class="card" aria-busy="true">
  <div class="loading" role="status">${t(lang, 'Loading invoices…', 'Carregando cobranças…')}</div>
</div>`;

export const loadingInline = (lang: Lang): string => `
<p class="loading loading-inline" role="status">${t(lang, 'Saving the customer…', 'Salvando o cliente…')}</p>`;

export const loadingOverlay = (lang: Lang): string => `
<div class="card loading-region" aria-busy="true">
  <div class="card-body stack stack-xs" inert>
    <p class="text-sm text-muted">${t(lang, 'Received in March', 'Recebido em março')}</p>
    <p class="text-2xl font-semibold tabular-nums">${t(lang, '$48,210.00', 'R$ 48.210,00')}</p>
    <p class="text-sm">${t(lang, '37 invoices paid, 4 due this week', '37 cobranças pagas, 4 vencem nesta semana')}</p>
  </div>
  <div class="loading loading-overlay" role="status">${t(lang, 'Updating the total…', 'Atualizando o total…')}</div>
</div>`;

export const loadingBar = (lang: Lang): string => `
<div class="card loading-region" aria-busy="true">
  <div class="loading-bar loading-bar-local" role="progressbar" aria-label="${t(lang, 'Loading March payments', 'Carregando os pagamentos de março')}"></div>
  <div class="card-body stack stack-xs">
    <p class="font-semibold">${t(lang, 'March payments', 'Pagamentos de março')}</p>
    <p class="text-sm text-muted">${t(lang, 'February stays on screen until March arrives.', 'Fevereiro continua na tela até março chegar.')}</p>
  </div>
</div>`;

export const dateField = (lang: Lang, id: string): string => `
<div class="field max-w-xs">
  <label class="label" for="${id}">${t(lang, 'Due date', 'Vencimento')}</label>
  <div class="date-field" data-date-field>
    <input class="input" id="${id}" name="due" type="date" value="2026-12-21">
  </div>
</div>`;

export const dateFieldLimits = (lang: Lang, id: string): string => `
<div class="field max-w-xs">
  <label class="label" for="${id}">${t(lang, 'Delivery date', 'Data da entrega')}</label>
  <div class="date-field" data-date-field data-week-start="1" data-disabled-days="0,6" data-disabled-dates="2026-12-24 2026-12-25">
    <input class="input" id="${id}" name="delivery" type="date" min="2026-12-07" max="2027-02-26" aria-describedby="${id}-hint">
  </div>
  <p class="hint" id="${id}-hint">${t(lang, 'Business days, from December 7 to February 26.', 'Dias úteis, de 7 de dezembro a 26 de fevereiro.')}</p>
</div>`;

export const dateFieldStates = (lang: Lang, id: string): string => `
<div class="field max-w-xs">
  <label class="label" for="${id}-wrong">${t(lang, 'Start date', 'Data de início')}</label>
  <div class="date-field" data-date-field>
    <input class="input" id="${id}-wrong" type="date" value="2025-02-10" aria-invalid="true" aria-describedby="${id}-error">
  </div>
  <p class="field-error" id="${id}-error">${t(lang, 'The start date is in the past.', 'A data de início já passou.')}</p>
</div>
<div class="field max-w-xs">
  <label class="label" for="${id}-off">${t(lang, 'Contract end', 'Fim do contrato')}</label>
  <div class="date-field" data-date-field>
    <input class="input" id="${id}-off" type="date" value="2027-06-30" disabled>
  </div>
</div>`;

/** `hotkey: false` leaves the shortcut out: on a page of the site, Ctrl+K belongs to the search of the site. */
export const commandPalette = (lang: Lang, id: string, href: string, { hotkey = true }: { readonly hotkey?: boolean } = {}): string => `
<button class="btn" type="button" data-open="${id}"${hotkey ? ' data-hotkey="mod+k"' : ''}>
  ${icons.search}
  ${t(lang, 'Search or run', 'Buscar ou executar')}${hotkey ? '\n  <kbd>Ctrl K</kbd>' : ''}
</button>

<dialog class="modal command" id="${id}" data-command aria-label="${t(lang, 'Command palette', 'Paleta de comandos')}">
  <div class="command-search">
    ${icons.search}
    <input class="command-input" type="text" role="combobox" aria-autocomplete="list" aria-controls="${id}-list" aria-expanded="true" aria-label="${t(lang, 'Search pages and actions', 'Buscar páginas e ações')}" placeholder="${t(lang, 'Search pages and actions', 'Buscar páginas e ações')}" autocomplete="off">
    <button class="close" type="button" data-close aria-label="${t(lang, 'Close', 'Fechar')}">${closeIcon}</button>
  </div>
  <div class="command-list" id="${id}-list" role="listbox" aria-label="${t(lang, 'Results', 'Resultados')}">
    <div role="group" aria-labelledby="${id}-go">
      <p class="command-group" id="${id}-go">${t(lang, 'Go to', 'Ir para')}</p>
      <a class="command-item" role="option" href="${href}">${icons.users}${t(lang, 'Customers', 'Clientes')}</a>
      <a class="command-item" role="option" href="${href}" data-keywords="${t(lang, 'billing bills', 'faturas boletos')}">${icons.card}${t(lang, 'Invoices', 'Cobranças')}</a>
      <a class="command-item" role="option" href="${href}">${icons.chart}${t(lang, 'Reports', 'Relatórios')}</a>
    </div>
    <div role="group" aria-labelledby="${id}-do">
      <p class="command-group" id="${id}-do">${t(lang, 'Actions', 'Ações')}</p>
      <button class="command-item" type="button" role="option" data-value="new-invoice">${icons.plus}${t(lang, 'New invoice', 'Nova cobrança')}</button>
      <button class="command-item" type="button" role="option" data-value="invite">${icons.mail}${t(lang, 'Invite a person', 'Convidar pessoa')}</button>
      <button class="command-item" type="button" role="option" aria-disabled="true">${icons.download}${t(lang, 'Export (nothing to export yet)', 'Exportar (nada para exportar ainda)')}</button>
    </div>
  </div>
  <p class="command-empty" hidden>${t(lang, 'Nothing found. Try another word.', 'Nada encontrado. Tente outra palavra.')}</p>
</dialog>`;

export const sheet = (lang: Lang, id: string): string => `
<button class="btn" type="button" data-open="${id}">${icons.sliders}${t(lang, 'Filter invoices', 'Filtrar cobranças')}</button>

<dialog class="modal sheet" id="${id}" aria-labelledby="${id}-title">
  <div class="modal-header">
    <h2 class="modal-title" id="${id}-title">${t(lang, 'Filter invoices', 'Filtrar cobranças')}</h2>
    <button class="close" type="button" data-close aria-label="${t(lang, 'Close', 'Fechar')}">${closeIcon}</button>
  </div>
  <div class="modal-body stack">
    <label class="choice"><input class="checkbox" type="checkbox" checked><span>${t(lang, 'Due this week', 'Vencem nesta semana')}</span></label>
    <label class="choice"><input class="checkbox" type="checkbox"><span>${t(lang, 'Overdue', 'Vencidas')}</span></label>
    <label class="choice"><input class="checkbox" type="checkbox"><span>${t(lang, 'Paid by Pix', 'Pagas por Pix')}</span></label>
  </div>
  <div class="modal-footer">
    <button class="btn" type="button" data-close>${t(lang, 'Cancel', 'Cancelar')}</button>
    <button class="btn btn-primary" type="button" data-close="apply">${t(lang, 'Show 14 invoices', 'Mostrar 14 cobranças')}</button>
  </div>
</dialog>`;

export const drawerStart = (lang: Lang, id: string, href: string): string => `
<button class="btn btn-icon" type="button" data-open="${id}" aria-label="${t(lang, 'Open menu', 'Abrir menu')}">${icons.menu}</button>

<dialog class="modal drawer drawer-start" id="${id}" aria-labelledby="${id}-title" style="--modal-w: 18rem">
  <div class="modal-header">
    <h2 class="modal-title" id="${id}-title">Contaboa</h2>
    <button class="close" type="button" data-close aria-label="${t(lang, 'Close menu', 'Fechar menu')}">${closeIcon}</button>
  </div>
  <nav class="modal-body" aria-label="${t(lang, 'Main', 'Principal')}">
    <div class="menu">
      <a class="menu-item" href="${href}" aria-current="page">${icons.home}${t(lang, 'Home', 'Início')}</a>
      <a class="menu-item" href="${href}">${icons.card}${t(lang, 'Invoices', 'Cobranças')}</a>
      <a class="menu-item" href="${href}">${icons.users}${t(lang, 'Customers', 'Clientes')}</a>
    </div>
  </nav>
</dialog>`;

export const tree = (lang: Lang): string => `
<ul class="tree max-w-xs" data-tree aria-label="${t(lang, 'Project files', 'Arquivos do projeto')}">
  <li data-value="contracts">
    <span class="tree-item">${folderIcon}${t(lang, 'Contracts', 'Contratos')}</span>
    <ul>
      <li data-value="contracts/2026" data-expanded="false">
        <span class="tree-item">${folderIcon}2026</span>
        <ul>
          <li data-value="contracts/2026/bakery.pdf"><span class="tree-item">${fileIcon}${t(lang, 'bakery.pdf', 'padaria.pdf')}</span></li>
          <li data-value="contracts/2026/studio.pdf"><span class="tree-item">${fileIcon}${t(lang, 'studio.pdf', 'estudio.pdf')}</span></li>
        </ul>
      </li>
      <li data-value="contracts/template.docx" aria-selected="true"><span class="tree-item">${fileIcon}${t(lang, 'template.docx', 'modelo.docx')}</span></li>
    </ul>
  </li>
  <li data-value="receipts" data-expanded="false">
    <span class="tree-item">${folderIcon}${t(lang, 'Receipts', 'Recibos')}</span>
    <ul>
      <li data-value="receipts/march.pdf"><span class="tree-item">${fileIcon}${t(lang, 'march.pdf', 'marco.pdf')}</span></li>
    </ul>
  </li>
  <li data-value="archive" aria-disabled="true"><span class="tree-item">${folderIcon}${t(lang, 'Archive (no access)', 'Arquivo morto (sem acesso)')}</span></li>
</ul>`;

export const treeLinks = (lang: Lang, href: string): string => `
<nav class="max-w-xs" aria-label="${t(lang, 'Help center', 'Central de ajuda')}">
  <ul class="tree" data-tree aria-label="${t(lang, 'Topics', 'Assuntos')}">
    <li>
      <span class="tree-item">${t(lang, 'Billing', 'Cobrança')}</span>
      <ul>
        <li><a class="tree-item" href="${href}" aria-current="page">${t(lang, 'Issue an invoice', 'Emitir uma cobrança')}</a></li>
        <li><a class="tree-item" href="${href}">${t(lang, 'Cancel an invoice', 'Cancelar uma cobrança')}</a></li>
      </ul>
    </li>
    <li data-expanded="false">
      <span class="tree-item">${t(lang, 'Team', 'Equipe')}</span>
      <ul>
        <li><a class="tree-item" href="${href}">${t(lang, 'Invite a person', 'Convidar uma pessoa')}</a></li>
      </ul>
    </li>
  </ul>
</nav>`;

export const resizable = (lang: Lang, id: string): string => `
<div class="resizable" data-resizable data-min="25" data-max="65" style="--pane: 38%">
  <div class="resizable-pane card" id="${id}">
    <div class="card-body stack stack-sm">
      <p class="font-semibold">${t(lang, 'Invoices', 'Cobranças')}</p>
      <p class="text-sm">${t(lang, 'Boa Massa Bakery, $149.90', 'Padaria Boa Massa, R$ 149,90')}</p>
      <p class="text-sm">${t(lang, 'Lume Studio, $89.00', 'Studio Lume, R$ 89,00')}</p>
    </div>
  </div>
  <div class="resizable-handle" role="separator" aria-controls="${id}" aria-label="${t(lang, 'Resize the invoice list', 'Redimensionar a lista de cobranças')}"></div>
  <div class="resizable-pane card">
    <div class="card-body stack stack-sm">
      <p class="font-semibold">${t(lang, 'Boa Massa Bakery', 'Padaria Boa Massa')}</p>
      <p class="text-sm text-muted">${t(lang, 'Due in 5 days, by Pix. The customer opened the link twice.', 'Vence em 5 dias, por Pix. O cliente abriu o link duas vezes.')}</p>
    </div>
  </div>
</div>`;

export const resizableVertical = (lang: Lang, id: string): string => `
<div class="resizable" data-resizable data-orientation="vertical" style="--pane: 55%; --resizable-h: 16rem">
  <div class="resizable-pane card" id="${id}">
    <div class="card-body">
      <p class="font-semibold">${t(lang, 'Message', 'Mensagem')}</p>
      <p class="text-sm text-muted">${t(lang, 'Hello, your invoice for December is ready.', 'Olá, a sua cobrança de dezembro está pronta.')}</p>
    </div>
  </div>
  <div class="resizable-handle" role="separator" aria-controls="${id}" aria-label="${t(lang, 'Resize the message', 'Redimensionar a mensagem')}"></div>
  <div class="resizable-pane card">
    <div class="card-body">
      <p class="font-semibold">${t(lang, 'Delivery log', 'Registro de envio')}</p>
      <p class="text-sm text-muted">${t(lang, 'Sent to 12 customers, 11 delivered.', 'Enviada a 12 clientes, 11 entregues.')}</p>
    </div>
  </div>
</div>`;

export const carousel = (lang: Lang): string => {
  const stories: readonly (readonly [string, string])[] = [
    ['Padaria Boa Massa', t(lang, 'Invoices went out in one afternoon instead of three days.', 'As cobranças saíram em uma tarde, no lugar de três dias.')],
    ['Studio Lume', t(lang, 'Late payments fell from 14 to 5 a month.', 'Os atrasos caíram de 14 para 5 por mês.')],
    ['Oficina Norte', t(lang, 'The whole team sees who has paid.', 'A equipe inteira vê quem já pagou.')],
    ['Casa Verde', t(lang, 'Customers pay by Pix from the link.', 'Os clientes pagam por Pix direto do link.')],
  ];
  return `
<section class="carousel" data-carousel aria-label="${t(lang, 'Customer stories', 'Histórias de clientes')}" style="--slide: min(85%, 18rem)">
  <ul class="carousel-track" tabindex="0" aria-label="${t(lang, 'Stories', 'Histórias')}">
${stories.map(([name, text]) => `    <li class="card"><div class="card-body"><p class="font-semibold">${name}</p><p class="text-sm text-muted mt-2">${text}</p></div></li>`).join('\n')}
  </ul>
  <div class="carousel-controls">
    <p class="carousel-status" aria-live="polite"></p>
    <button class="btn btn-icon btn-sm" type="button" data-carousel-step="-1" aria-label="${t(lang, 'Previous story', 'História anterior')}">${arrowLeft}</button>
    <button class="btn btn-icon btn-sm" type="button" data-carousel-step="1" aria-label="${t(lang, 'Next story', 'Próxima história')}">${arrowRight}</button>
  </div>
</section>`;
};

export const comboboxFilter = (lang: Lang, id: string): string => `
<div class="field max-w-xs">
  <label class="label" for="${id}">${t(lang, 'Customer city', 'Cidade do cliente')}</label>
  <div data-combobox data-combobox-filter>
    <input id="${id}" class="input" role="combobox" aria-expanded="false" aria-controls="${id}-list" aria-autocomplete="list" autocomplete="off" placeholder="${t(lang, 'Type a city', 'Digite uma cidade')}">
    <div id="${id}-list" role="listbox" aria-label="${t(lang, 'Cities', 'Cidades')}" hidden>
      <div role="option">Belém</div>
      <div role="option">Curitiba</div>
      <div role="option" data-keywords="Floripa">Florianópolis</div>
      <div role="option">São Luís</div>
      <div role="option" data-keywords="sampa">São Paulo</div>
    </div>
  </div>
</div>`;
