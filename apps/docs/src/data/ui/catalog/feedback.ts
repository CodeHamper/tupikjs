import { l } from '../../i18n';
import { commandPalette, drawerStart, loadingBar, loadingInline, loadingOverlay, loadingRegion, sheet } from '../app-components';
import { icon, icons } from '../snippets';
import { t, type UiCatalogEntry } from './types';

/** Retorno: selos, indicadores, status, alertas, banner, toast, dicas, modal, drawer, popover, dropdown, menu e carregamento. */

const closeIcon = icon('<path d="M6 6l12 12M18 6 6 18"/>');
const copyIcon = icon('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>');
const trashIcon = icon('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>');
const editIcon = icon('<path d="M4 20h4L19 9l-4-4L4 16v4Z"/>');
const duplicateIcon = icon('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>');
const chevronIcon = icon('<path d="m6 9 6 6 6-6"/>');
const userIcon = icon('<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4.2-6 8-6s7 2 8 6"/>');
const teamIcon = icon('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/>');
const billingIcon = icon('<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>');
const signOutIcon = icon('<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10"/>');

const entries: readonly UiCatalogEntry[] = [
  {
    id: 'badge',
    name: l('Badges', 'Selos'),
    text: l('Short words for the state of a record, with a fixed meaning for each color.', 'Palavras curtas para o estado de um registro, com significado fixo para cada cor.'),
    covers: ['badge'],
    section: 'badges',
    size: 'wide',
    html: (lang) => `
<span class="badge">${t(lang, 'Draft', 'Rascunho')}</span>
<span class="badge badge-brand">${t(lang, 'New', 'Novo')}</span>
<span class="badge badge-success">${t(lang, 'Paid', 'Pago')}</span>
<span class="badge badge-warning">${t(lang, 'Due today', 'Vence hoje')}</span>
<span class="badge badge-danger">${t(lang, 'Overdue', 'Atrasado')}</span>
<span class="badge badge-info">${t(lang, 'Under review', 'Em análise')}</span>
<span class="badge badge-solid badge-success">${t(lang, 'Pro', 'Pro')}</span>
<span class="badge badge-outline">${t(lang, 'Beta', 'Beta')}</span>
<span class="badge badge-square badge-info">v2.4</span>
<span class="badge badge-lg badge-success">${t(lang, 'Subscription active', 'Assinatura ativa')}</span>`,
  },
  {
    id: 'badge-dot',
    name: l('Badge with a dot', 'Selo com ponto'),
    text: l('The dot is decorative in a table: the text still says the state.', 'O ponto é decorativo numa tabela: o texto continua dizendo o estado.'),
    covers: ['badge'],
    section: 'badge-shape',
    html: (lang) => `
<div class="cluster">
  <span class="badge badge-success badge-dot">${t(lang, 'Active', 'Ativo')}</span>
  <span class="badge badge-warning badge-dot">${t(lang, 'Pending', 'Pendente')}</span>
  <span class="badge badge-danger badge-dot">${t(lang, 'Canceled', 'Cancelado')}</span>
</div>`,
  },
  {
    id: 'indicator',
    name: l('Counter on an icon', 'Contador sobre ícone'),
    text: l('A number in the corner of an icon, with the full count in the button name.', 'Um número no canto do ícone, com a contagem completa no nome do botão.'),
    covers: ['indicator'],
    section: 'counter',
    html: (lang) => `
<button class="btn btn-ghost btn-icon" type="button" aria-label="${t(lang, 'Notifications, 3 unread', 'Notificações, 3 não lidas')}">
  <span class="indicator">
    ${icons.bell}
    <span class="indicator-count" aria-hidden="true">3</span>
  </span>
</button>
<button class="btn btn-ghost btn-icon" type="button" aria-label="${t(lang, 'Messages, 12 unread', 'Mensagens, 12 não lidas')}">
  <span class="indicator">
    ${icons.mail}
    <span class="indicator-count" aria-hidden="true">12</span>
  </span>
</button>`,
  },
  {
    id: 'status',
    name: l('Live status', 'Estado ao vivo'),
    text: l('A colored dot with a short text for the state of something running now.', 'Um ponto colorido com texto curto para o estado de algo em andamento.'),
    covers: ['status'],
    section: 'status',
    size: 'wide',
    states: ['data-status="success"', 'data-status="brand"', 'data-status="warning"', 'data-status="danger"', 'data-status="info"', 'status-pulse'],
    html: (lang) => `
<div class="stack">
  <span class="status" data-status="success">${t(lang, 'Operational', 'Operando')}</span>
  <span class="status status-pulse" data-status="brand" role="status">${t(lang, 'Importing 148 invoices', 'Importando 148 cobranças')}</span>
  <span class="status" data-status="warning">${t(lang, 'Slow answers', 'Respostas lentas')}</span>
  <span class="status" data-status="danger">${t(lang, 'Offline', 'Fora do ar')}</span>
  <span class="status" data-status="info">${t(lang, 'Maintenance at 22:00', 'Manutenção às 22h')}</span>
  <span class="status">${t(lang, 'Paused', 'Pausado')}</span>
</div>`,
  },
  {
    id: 'alert',
    name: l('Alerts', 'Alertas'),
    text: l('A notice inside the page, in four tones, always with an icon and a title.', 'Um aviso dentro da página, em quatro tons, sempre com ícone e título.'),
    covers: ['alert'],
    section: 'alerts',
    size: 'wide',
    layout: 'block',
    html: (lang) => `
<div class="stack max-w-2xl">
  <div class="alert alert-info" role="status">
    ${icons.info}
    <div>
      <p class="alert-title">${t(lang, 'A new calendar view is available', 'Nova visão de agenda disponível')}</p>
      <p class="alert-body">${t(lang, 'Refresh the page to use the weekly calendar.', 'Atualize a página para usar a agenda semanal.')}</p>
    </div>
  </div>
  <div class="alert alert-success" role="status">
    ${icons.check}
    <div>
      <p class="alert-title">${t(lang, 'Invoice sent', 'Cobrança enviada')}</p>
      <p class="alert-body">${t(lang, 'Boa Massa Bakery received the payment link by email.', 'A Padaria Boa Massa recebeu o link de pagamento por e-mail.')}</p>
    </div>
  </div>
  <div class="alert alert-warning" role="status">
    ${icons.alert}
    <div>
      <p class="alert-title">${t(lang, 'Your plan ends in 3 days', 'Seu plano vence em 3 dias')}</p>
      <p class="alert-body">${t(lang, 'Renew by Friday to keep access to issuing receipts.', 'Renove até sexta-feira para manter a emissão de notas.')}</p>
    </div>
  </div>
  <div class="alert alert-danger" role="alert">
    ${icons.alert}
    <div>
      <p class="alert-title">${t(lang, 'We could not charge the card', 'Não conseguimos cobrar o cartão')}</p>
      <p class="alert-body">${t(lang, 'The bank declined the payment. Update the card details to keep your plan active.', 'O banco recusou a compra. Atualize os dados do cartão para manter o plano ativo.')}</p>
    </div>
  </div>
</div>`,
  },
  {
    id: 'alert-actions',
    name: l('Alert with actions and dismiss', 'Alerta com ações e dispensar'),
    text: l('Up to two text actions under the message, and a close button for notices that block nothing.', 'Até duas ações em texto sob a mensagem, e um botão de fechar para avisos que não bloqueiam nada.'),
    covers: ['alert', 'close'],
    section: 'alert-actions',
    layout: 'block',
    html: (lang) => `
<div class="max-w-2xl">
  <div class="alert alert-warning" role="status">
    ${icons.alert}
    <div>
      <p class="alert-title">${t(lang, '4 invoices are due this week', '4 cobranças vencem esta semana')}</p>
      <p class="alert-body">${t(lang, 'Send a reminder to your customers before the due date.', 'Envie um lembrete aos clientes antes do vencimento.')}</p>
      <div class="alert-actions">
        <button type="button">${t(lang, 'Send reminders', 'Enviar lembretes')}</button>
        <button type="button">${t(lang, 'View invoices', 'Ver cobranças')}</button>
      </div>
    </div>
    <button class="close" type="button" data-dismiss aria-label="${t(lang, 'Dismiss notice', 'Dispensar aviso')}">${closeIcon}</button>
  </div>
</div>`,
  },
  {
    id: 'banner',
    name: l('Top banner', 'Banner no topo'),
    text: l('A full-width strip for a notice across the whole site, with one link and a close button.', 'Uma faixa de largura total para um aviso de todo o site, com um link e um botão de fechar.'),
    covers: ['banner'],
    section: 'banner',
    layout: 'block',
    html: (lang) => `
<div class="banner" role="status">
  <span>${t(lang, 'Scheduled maintenance on Saturday, 10 to 11 pm. The system will be unavailable.', 'Manutenção programada no sábado, das 22h às 23h. O sistema ficará indisponível.')}</span>
  <button type="button" class="btn btn-sm">${t(lang, 'Learn more', 'Saiba mais')}</button>
  <button class="close" type="button" data-dismiss aria-label="${t(lang, 'Close notice', 'Fechar aviso')}">${closeIcon}</button>
</div>`,
  },
  {
    id: 'toast',
    name: l('Toast', 'Toast'),
    text: l('A confirmation of a finished action. The app places it in the toast region; here it shows its look.', 'Confirma uma ação concluída. A aplicação o posiciona na região de toasts; aqui você vê o visual.'),
    covers: ['toast'],
    section: 'toasts',
    layout: 'block',
    html: (lang) => `
<div class="stack max-w-sm">
  <div class="toast toast-success" role="status">
    ${icons.check}
    <div>
      <p class="toast-title">${t(lang, 'Changes saved', 'Alterações salvas')}</p>
      <p class="toast-text">${t(lang, 'Your company details have been updated.', 'Os dados da empresa foram atualizados.')}</p>
    </div>
    <button class="close" type="button" data-dismiss aria-label="${t(lang, 'Close notification', 'Fechar notificação')}">${closeIcon}</button>
  </div>
  <div class="toast toast-inverse" role="status">
    <div>
      <p class="toast-title">${t(lang, 'Invoice created', 'Cobrança criada')}</p>
      <p class="toast-text">${t(lang, 'Sent to ana@boabakery.com.', 'Enviada para ana@boabakery.com.')}</p>
    </div>
    <button class="close" type="button" data-dismiss aria-label="${t(lang, 'Close notification', 'Fechar notificação')}">${closeIcon}</button>
  </div>
</div>`,
  },
  {
    id: 'tooltip',
    name: l('Tooltips', 'Dicas'),
    text: l('A short tip on hover or focus, in four sides. It repeats the label; it never replaces it.', 'Uma dica curta ao passar o mouse ou focar, em quatro lados. Repete o rótulo; nunca o substitui.'),
    covers: ['tooltip'],
    section: 'tooltip',
    size: 'wide',
    html: (lang) => `
<button class="btn btn-ghost btn-icon" type="button" data-tooltip="${t(lang, 'Copy payment link', 'Copiar link de pagamento')}" aria-label="${t(lang, 'Copy payment link', 'Copiar link de pagamento')}">${copyIcon}</button>
<button class="btn btn-ghost btn-icon" type="button" data-tooltip="${t(lang, 'Delete invoice', 'Excluir cobrança')}" data-tooltip-pos="bottom" aria-label="${t(lang, 'Delete invoice', 'Excluir cobrança')}">${trashIcon}</button>
<button class="btn btn-sm" type="button" data-tooltip="${t(lang, 'Shown on the left', 'Aparece à esquerda')}" data-tooltip-pos="left">${t(lang, 'Left', 'Esquerda')}</button>
<button class="btn btn-sm" type="button" data-tooltip="${t(lang, 'Shown on the right', 'Aparece à direita')}" data-tooltip-pos="right">${t(lang, 'Right', 'Direita')}</button>`,
  },
  {
    id: 'modal',
    name: l('Modal dialog', 'Modal'),
    text: l('A confirmation over the page. Focus stays inside it, Esc closes it and the title names it.', 'Uma confirmação sobre a página. O foco fica preso dentro dele, a tecla Esc fecha e o título dá o nome.'),
    covers: ['modal'],
    section: 'modal',
    html: (lang) => `
<button class="btn btn-danger" type="button" data-open="cat-modal-delete">${t(lang, 'Delete customer', 'Excluir cliente')}</button>
<dialog class="modal modal-sm" id="cat-modal-delete" aria-labelledby="cat-modal-delete-title">
  <div class="modal-header">
    <div>
      <h3 class="modal-title" id="cat-modal-delete-title">${t(lang, 'Delete Boa Massa Bakery?', 'Excluir Padaria Boa Massa?')}</h3>
      <p class="modal-description">${t(lang, 'The 12 open invoices will be canceled. This cannot be undone.', 'As 12 cobranças em aberto serão canceladas. Esta ação não pode ser desfeita.')}</p>
    </div>
    <button class="close" type="button" data-close aria-label="${t(lang, 'Close', 'Fechar')}">${closeIcon}</button>
  </div>
  <div class="modal-footer">
    <button class="btn" type="button" data-close="cancel">${t(lang, 'Cancel', 'Cancelar')}</button>
    <button class="btn btn-danger" type="button" data-close="confirm">${t(lang, 'Delete customer', 'Excluir cliente')}</button>
  </div>
</dialog>`,
  },
  {
    id: 'drawer',
    name: l('Side drawer', 'Painel lateral'),
    text: l('Details of one item, opened from the list without losing the place in it.', 'Detalhes de um item, abertos a partir da lista sem perder a posição nela.'),
    covers: ['modal'],
    section: 'drawer',
    html: (lang) => `
<button class="btn" type="button" data-open="cat-drawer-invoice">${t(lang, 'View invoice details', 'Ver detalhes da cobrança')}</button>
<dialog class="modal drawer" id="cat-drawer-invoice" aria-labelledby="cat-drawer-invoice-title">
  <div class="modal-header">
    <div>
      <h3 class="modal-title" id="cat-drawer-invoice-title">${t(lang, 'Invoice 1042', 'Cobrança 1042')}</h3>
      <p class="modal-description">${t(lang, 'Boa Massa Bakery', 'Padaria Boa Massa')}</p>
    </div>
    <button class="close" type="button" data-close aria-label="${t(lang, 'Close panel', 'Fechar painel')}">${closeIcon}</button>
  </div>
  <div class="modal-body stack">
    <div class="cluster">
      <span class="badge badge-warning badge-dot">${t(lang, 'Due in 5 days', 'Vence em 5 dias')}</span>
      <span class="text-sm text-muted">${t(lang, '$149.90 via Pix', 'R$ 149,90 via Pix')}</span>
    </div>
    <p>${t(lang, 'The customer opened the link twice and has not paid yet.', 'O cliente abriu o link duas vezes e ainda não pagou.')}</p>
  </div>
  <div class="modal-footer">
    <button class="btn" type="button" data-close>${t(lang, 'Close', 'Fechar')}</button>
    <button class="btn btn-primary" type="button">${t(lang, 'Resend link', 'Reenviar link')}</button>
  </div>
</dialog>`,
  },
  {
    id: 'popover',
    name: l('Popover', 'Popover'),
    text: l('A small panel with information, opened by its button with no script.', 'Um painel pequeno com informações, aberto pelo próprio botão, sem script.'),
    covers: ['popover'],
    section: 'popover',
    html: (lang) => `
<button class="btn" type="button" popovertarget="cat-popover-due">${t(lang, 'How due dates work', 'Como funciona o vencimento')}</button>
<div class="popover" id="cat-popover-due" popover>
  <p class="font-semibold">${t(lang, 'Automatic due date', 'Vencimento automático')}</p>
  <p class="text-sm text-muted mt-2">${t(lang, 'An invoice is due 7 days after it is issued.', 'Uma cobrança vence 7 dias após a emissão.')}</p>
</div>`,
  },
  {
    id: 'dropdown',
    name: l('Dropdown menu', 'Menu suspenso'),
    text: l('A list of actions for one item, with a group label, a shortcut and a destructive action last.', 'Uma lista de ações de um item, com rótulo de grupo e atalho, e a ação destrutiva por último.'),
    covers: ['dropdown'],
    section: 'dropdown',
    size: 'wide',
    html: (lang) => `
<details class="dropdown">
  <summary class="btn">
    ${t(lang, 'Actions', 'Ações')}
    ${chevronIcon}
  </summary>
  <div class="dropdown-menu">
    <p class="menu-label">${t(lang, 'Invoice', 'Cobrança')}</p>
    <button class="menu-item" type="button">
      ${editIcon}
      ${t(lang, 'Edit', 'Editar')}
      <kbd>E</kbd>
    </button>
    <button class="menu-item" type="button">
      ${duplicateIcon}
      ${t(lang, 'Duplicate', 'Duplicar')}
      <kbd>D</kbd>
    </button>
    <div class="menu-divider"></div>
    <button class="menu-item menu-item-danger" type="button">
      ${trashIcon}
      ${t(lang, 'Delete', 'Excluir')}
    </button>
  </div>
</details>
<details class="dropdown dropdown-end">
  <summary class="btn btn-ghost btn-icon" aria-label="${t(lang, 'More actions', 'Mais ações')}">${icons.dots}</summary>
  <div class="dropdown-menu">
    <button class="menu-item" type="button">${t(lang, 'View profile', 'Ver perfil')}</button>
    <button class="menu-item" type="button">${t(lang, 'Settings', 'Configurações')}</button>
    <div class="menu-divider"></div>
    <button class="menu-item" type="button">
      ${signOutIcon}
      ${t(lang, 'Sign out', 'Sair')}
    </button>
  </div>
</details>`,
  },
  {
    id: 'menu',
    name: l('Vertical menu', 'Menu vertical'),
    text: l('A side navigation list: the current page is marked, an unavailable item is disabled.', 'Uma lista de navegação lateral: a página atual fica marcada e um item indisponível fica desabilitado.'),
    covers: ['menu'],
    section: 'vertical-menu',
    layout: 'block',
    html: (lang) => `
<nav class="max-w-xs" aria-label="${t(lang, 'Settings', 'Configurações')}">
  <div class="menu">
    <a class="menu-item" href="#c-menu" aria-current="page">
      ${userIcon}
      ${t(lang, 'Company profile', 'Perfil da empresa')}
    </a>
    <a class="menu-item" href="#c-menu">
      ${teamIcon}
      ${t(lang, 'Team', 'Equipe')}
    </a>
    <a class="menu-item" href="#c-menu">
      ${billingIcon}
      ${t(lang, 'Billing and plan', 'Cobrança e plano')}
    </a>
    <button class="menu-item" type="button" disabled>
      ${icons.inbox}
      ${t(lang, 'Audit log (on the Business plan)', 'Registro de auditoria (no plano Business)')}
    </button>
  </div>
</nav>`,
  },
  {
    id: 'drawer-start',
    name: l('Drawer from the start side', 'Painel do lado do começo'),
    text: l('The phone menu of an application, opened from the top bar.', 'O menu do celular de uma aplicação, aberto pela barra superior.'),
    covers: ['modal'],
    section: 'drawer-start',
    html: (lang) => drawerStart(lang, 'cat-drawer-start', '#c-drawer-start'),
  },
  {
    id: 'sheet',
    name: l('Bottom sheet', 'Folha inferior'),
    text: l('A modal that rises from the bottom edge. The content scrolls and the actions stay in view.', 'Um modal que sobe pela borda inferior. O conteúdo rola, e as ações continuam visíveis.'),
    covers: ['sheet'],
    section: 'sheet',
    html: (lang) => sheet(lang, 'cat-sheet'),
  },
  {
    id: 'command',
    name: l('Command palette', 'Paleta de comandos'),
    text: l('Search pages and actions from the keyboard. Opens with the button; `data-hotkey` adds a keyboard shortcut.', 'Busca páginas e ações pelo teclado. Abre pelo botão, e `data-hotkey` adiciona um atalho.'),
    covers: ['command'],
    section: 'overview',
    states: ['aria-selected', 'aria-disabled'],
    html: (lang) => commandPalette(lang, 'cat-command', '#c-command', { hotkey: false }),
  },
  {
    id: 'loading',
    name: l('Loading state', 'Estado de carregamento'),
    text: l('A ring with a visible text: for a region, in a line, or over content that is being refreshed.', 'Um anel com texto visível: para uma região, na linha ou sobre um conteúdo que está sendo atualizado.'),
    covers: ['loading'],
    section: 'overview',
    size: 'wide',
    layout: 'block',
    states: ['aria-busy', 'inert'],
    html: (lang) => `<div class="grid-auto" style="--min: 13rem">${loadingRegion(lang)}${loadingOverlay(lang)}
</div>${loadingInline(lang)}`,
  },
  {
    id: 'loading-bar',
    name: l('Loading bar', 'Barra de carregamento'),
    text: l('A thin bar for a page or a region on its way. This site shows it on slow page changes.', 'Uma barra fina para uma página ou região em carregamento. Este site a mostra quando a troca de página é lenta.'),
    covers: ['loading-bar'],
    section: 'bar',
    layout: 'block',
    html: (lang) => loadingBar(lang),
  },
];

export default entries;
