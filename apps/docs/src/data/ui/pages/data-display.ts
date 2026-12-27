import { l, type Localized } from '../../i18n';
import { icons, tr, type Lang } from '../snippets';
import { progressIndeterminateSection } from '../state-sections';
import { uiCdn } from '../shared';
import type { UiDocPage } from '../types';

/** Uma cobrança de exemplo: dados repetidos ficam em objeto e viram HTML com .map. */
interface Invoice {
  initials: string;
  accent: string;
  customer: string;
  ref: Localized;
  method: Localized;
  due: Localized;
  status: '' | 'success' | 'warning' | 'danger';
  label: Localized;
  amount: Localized;
  selected?: boolean;
}

const invoices: readonly Invoice[] = [
  { initials: 'O2', accent: ' avatar-neutral', customer: 'Oficina 22', ref: l('Full service', 'Revisão completa'), method: l('Bank slip', 'Boleto'), due: l('Mar 2, 2026', '02/03/2026'), status: 'danger', label: l('Overdue', 'Atrasado'), amount: l('$2,450.00', 'R$ 2.450,00') },
  { initials: 'SL', accent: '', customer: 'Studio Lume', ref: l('March retainer', 'Mensalidade de março'), method: l('Pix', 'Pix'), due: l('Mar 10, 2026', '10/03/2026'), status: 'success', label: l('Paid', 'Pago'), amount: l('$1,200.00', 'R$ 1.200,00'), selected: true },
  { initials: 'CV', accent: ' avatar-accent', customer: 'Casa Verde', ref: l('Order 1042', 'Pedido 1042'), method: l('Bank slip', 'Boleto'), due: l('Mar 12, 2026', '12/03/2026'), status: 'warning', label: l('Due today', 'Vence hoje'), amount: l('$680.00', 'R$ 680,00') },
  { initials: 'NC', accent: '', customer: 'Nexo Contábil', ref: l('Fees', 'Honorários'), method: l('Card', 'Cartão'), due: l('Mar 15, 2026', '15/03/2026'), status: '', label: l('Open', 'Aberto'), amount: l('$890.00', 'R$ 890,00') },
];

const invoiceRows = (lang: Lang): string =>
  invoices
    .map(
      (c) => `
        <tr${c.selected ? ' aria-selected="true"' : ''}>
          <td><input class="checkbox" type="checkbox" aria-label="${lang === 'en' ? 'Select' : 'Selecionar'} ${c.customer}"${c.selected ? ' checked' : ''}></td>
          <td><div class="person"><span class="avatar avatar-sm${c.accent}" aria-hidden="true">${c.initials}</span><span class="min-w-0"><span class="person-name block">${c.customer}</span><span class="person-meta block">${tr(c.ref, lang)}</span></span></div></td>
          <td class="muted">${tr(c.method, lang)}</td>
          <td class="muted">${tr(c.due, lang)}</td>
          <td><span class="badge${c.status ? ` badge-${c.status}` : ''} badge-dot">${tr(c.label, lang)}</span></td>
          <td class="num">${tr(c.amount, lang)}</td>
          <td class="actions"><button class="btn btn-ghost btn-icon btn-sm" type="button" aria-label="${lang === 'en' ? 'Actions for' : 'Ações de'} ${c.customer}">${icons.dots}</button></td>
        </tr>`,
    )
    .join('');

/** Tabela completa com barra de ferramentas: card, toolbar, tabela e rodapé com paginação. */
const fullTable = (lang: Lang): string =>
  lang === 'en'
    ? `
<section class="card" aria-labelledby="invoices-title">
  <div class="card-header">
    <div>
      <h3 class="card-title" id="invoices-title">March invoices</h3>
      <p class="card-description">38 invoices, $61,140.00 in total</p>
    </div>
    <button class="btn btn-primary btn-sm" type="button">${icons.plus}New invoice</button>
  </div>
  <div class="toolbar">
    <div class="input-icon">
      ${icons.search}
      <input class="input input-sm" type="search" placeholder="Filter by customer" aria-label="Filter by customer">
    </div>
    <select class="select input-sm w-auto" aria-label="Status">
      <option>All statuses</option><option>Paid</option><option>Open</option><option>Overdue</option>
    </select>
  </div>
  <div class="table-wrap">
    <table class="table table-hover">
      <caption class="sr-only">March invoices, sorted by due date</caption>
      <thead>
        <tr>
          <th scope="col"><input class="checkbox" type="checkbox" aria-label="Select all"></th>
          <th scope="col">Customer</th><th scope="col">Method</th><th scope="col">Due date</th><th scope="col">Status</th>
          <th scope="col" class="num">Amount</th><th scope="col" class="actions"><span class="sr-only">Actions</span></th>
        </tr>
      </thead>
      <tbody>${invoiceRows(lang)}
      </tbody>
    </table>
  </div>
  <div class="card-footer justify-between">
    <span class="text-sm text-muted">Showing 4 of 38</span>
    <nav class="pagination" aria-label="Pages">
      <a class="page-link" aria-disabled="true" href="#">Previous</a>
      <a class="page-link" aria-current="page" href="#">1</a>
      <a class="page-link" href="#">2</a>
      <a class="page-link" href="#">3</a>
      <a class="page-link" href="#">Next</a>
    </nav>
  </div>
</section>`
    : `
<section class="card" aria-labelledby="titulo-cobrancas">
  <div class="card-header">
    <div>
      <h3 class="card-title" id="titulo-cobrancas">Cobranças de março</h3>
      <p class="card-description">38 cobranças, R$ 61.140,00 no total</p>
    </div>
    <button class="btn btn-primary btn-sm" type="button">${icons.plus}Nova cobrança</button>
  </div>
  <div class="toolbar">
    <div class="input-icon">
      ${icons.search}
      <input class="input input-sm" type="search" placeholder="Filtrar por cliente" aria-label="Filtrar por cliente">
    </div>
    <select class="select input-sm w-auto" aria-label="Status">
      <option>Todos os status</option><option>Pago</option><option>Aberto</option><option>Atrasado</option>
    </select>
  </div>
  <div class="table-wrap">
    <table class="table table-hover">
      <caption class="sr-only">Cobranças de março, ordenadas por vencimento</caption>
      <thead>
        <tr>
          <th scope="col"><input class="checkbox" type="checkbox" aria-label="Selecionar todas"></th>
          <th scope="col">Cliente</th><th scope="col">Forma</th><th scope="col">Vencimento</th><th scope="col">Status</th>
          <th scope="col" class="num">Valor</th><th scope="col" class="actions"><span class="sr-only">Ações</span></th>
        </tr>
      </thead>
      <tbody>${invoiceRows(lang)}
      </tbody>
    </table>
  </div>
  <div class="card-footer justify-between">
    <span class="text-sm text-muted">Mostrando 4 de 38</span>
    <nav class="pagination" aria-label="Páginas">
      <a class="page-link" aria-disabled="true" href="#">Anterior</a>
      <a class="page-link" aria-current="page" href="#">1</a>
      <a class="page-link" href="#">2</a>
      <a class="page-link" href="#">3</a>
      <a class="page-link" href="#">Próxima</a>
    </nav>
  </div>
</section>`;

/** As linhas da tabela de dados: a mesma cobrança, com o valor e a data em formato de máquina para ordenar. */
const dataRows: readonly { key: string; customer: string; due: string; dueText: Localized; status: 'success' | 'warning' | 'danger' | 'info'; label: Localized; amount: string; amountText: Localized }[] = [
  { key: '1041', customer: 'Oficina 22', due: '2026-03-02', dueText: l('Mar 2, 2026', '02/03/2026'), status: 'danger', label: l('Overdue', 'Atrasado'), amount: '2450', amountText: l('$2,450.00', 'R$ 2.450,00') },
  { key: '1042', customer: 'Studio Lume', due: '2026-03-10', dueText: l('Mar 10, 2026', '10/03/2026'), status: 'success', label: l('Paid', 'Pago'), amount: '1200', amountText: l('$1,200.00', 'R$ 1.200,00') },
  { key: '1043', customer: 'Casa Verde', due: '2026-03-12', dueText: l('Mar 12, 2026', '12/03/2026'), status: 'warning', label: l('Due today', 'Vence hoje'), amount: '680', amountText: l('$680.00', 'R$ 680,00') },
  { key: '1044', customer: 'Nexo Contábil', due: '2026-03-15', dueText: l('Mar 15, 2026', '15/03/2026'), status: 'info', label: l('Open', 'Aberto'), amount: '890', amountText: l('$890.00', 'R$ 890,00') },
];

/** A tabela de dados completa: ordenação, seleção, barra de ações, densidade, coluna fixa, paginação e blocos no celular. */
const dataTable = (lang: Lang): string => {
  const t = (en: string, pt: string): string => (lang === 'en' ? en : pt);
  const customer = t('Customer', 'Cliente');
  const due = t('Due date', 'Vencimento');
  const amount = t('Amount', 'Valor');
  const rows = dataRows
    .map(
      (row) => `
        <tr data-key="${row.key}">
          <td><input class="checkbox" type="checkbox" data-tk-select aria-label="${t('Select', 'Selecionar')} ${row.customer}"></td>
          <td data-sticky-col data-label="${customer}">${row.customer}</td>
          <td data-label="${due}" data-value="${row.due}">${tr(row.dueText, lang)}</td>
          <td data-label="Status"><span class="badge badge-${row.status} badge-dot">${tr(row.label, lang)}</span></td>
          <td data-label="${amount}" data-value="${row.amount}" class="num">${tr(row.amountText, lang)}</td>
        </tr>`,
    )
    .join('');
  return `
<section class="card" aria-labelledby="data-table-title">
  <div class="card-header"><h3 class="card-title" id="data-table-title">${t('March invoices', 'Cobranças de março')}</h3></div>
  <div class="table-bulk-bar" data-tk-for="invoices" hidden>
    <span class="grow"><strong data-selected-count>0</strong> ${t('selected', 'selecionadas')}</span>
    <button class="btn btn-sm" type="button">${t('Send reminder', 'Enviar lembrete')}</button>
  </div>
  <div class="table-wrap">
    <table class="table table-hover" id="invoices" data-tk-table data-density="compact" data-sticky-header data-responsive
      data-live-ascending="${t('Sorted by {column}, ascending', 'Ordenado por {column}, crescente')}"
      data-live-descending="${t('Sorted by {column}, descending', 'Ordenado por {column}, decrescente')}"
      data-live-none="${t('Original order', 'Ordem original')}">
      <caption class="sr-only">${t('March invoices', 'Cobranças de março')}</caption>
      <thead>
        <tr>
          <th scope="col"><input class="checkbox" type="checkbox" data-tk-select aria-label="${t('Select all', 'Selecionar todas')}"></th>
          <th scope="col" data-sticky-col><button class="th-sort" type="button" data-sort="customer">${customer}</button></th>
          <th scope="col"><button class="th-sort" type="button" data-sort="due">${due}</button></th>
          <th scope="col">Status</th>
          <th scope="col" class="num"><button class="th-sort" type="button" data-sort="amount">${amount}</button></th>
        </tr>
      </thead>
      <tbody>${rows}
      </tbody>
    </table>
  </div>
  <div class="card-footer justify-between">
    <span class="text-sm text-muted">${t('4 of 38 invoices', '4 de 38 cobranças')}</span>
    <nav class="pagination" data-tk-for="invoices" aria-label="${t('Invoice pages', 'Páginas de cobranças')}">
      <a class="page-link" data-page="prev" aria-disabled="true" href="?page=1">${t('Previous', 'Anterior')}</a>
      <a class="page-link" aria-current="page" href="?page=1">1</a>
      <a class="page-link" href="?page=2">2</a>
      <a class="page-link" href="?page=3">3</a>
      <a class="page-link" data-page="next" href="?page=2">${t('Next', 'Próxima')}</a>
    </nav>
  </div>
</section>`;
};

const REMOTE_CODE = `const table = document.getElementById('invoices'); // <table id="invoices" data-tk-table="remote">
const query = new URLSearchParams();
let running; // the request in progress

async function load() {
  running?.abort(); // a new click makes the previous answer old
  const request = (running = new AbortController());
  table.setAttribute('aria-busy', 'true');
  try {
    const response = await fetch(\`/invoices/rows?\${query}\`, { signal: request.signal });
    if (!response.ok) throw new Error(String(response.status));
    table.tBodies[0].innerHTML = await response.text(); // HTML rendered and escaped by your server
  } catch (error) {
    if (!request.signal.aborted) throw error; // show your error state here
  } finally {
    if (request === running) table.removeAttribute('aria-busy');
  }
}

table.addEventListener('tupik:sort', (event) => {
  const { column, direction } = event.detail;
  query.set('sort', column);
  query.set('direction', direction); // 'none': the default order of the server
  load();
});

table.addEventListener('tupik:page', (event) => {
  query.set('page', String(event.detail.page));
  load();
});`;

/** Itens da lista de atividade. */
const activities: readonly { icon: string; text: Localized; meta: Localized }[] = [
  { icon: icons.check, text: l('Studio Lume paid $1,200.00', 'Studio Lume pagou R$ 1.200,00'), meta: l('Pix · 12 min ago', 'Pix · há 12 min') },
  { icon: icons.mail, text: l('Reminder sent to Casa Verde', 'Lembrete enviado para Casa Verde'), meta: l('WhatsApp · 1 h ago', 'WhatsApp · há 1 h') },
  { icon: icons.card, text: l('New invoice for Oficina 22', 'Nova cobrança para Oficina 22'), meta: l('Bank slip · 3 h ago', 'Boleto · há 3 h') },
];

const activityList = (lang: Lang): string =>
  activities
    .map(
      (a) => `
  <li class="list-item">
    <span class="icon-box icon-box-neutral" style="--size: 2rem">${a.icon}</span>
    <div class="list-item-main"><p class="text-sm font-medium truncate">${tr(a.text, lang)}</p><p class="text-xs text-subtle">${tr(a.meta, lang)}</p></div>
  </li>`,
    )
    .join('');

/** Card de atividade no idioma pedido. */
const activityCard = (lang: Lang): string => `
<section class="card" aria-labelledby="activity-title">
  <div class="card-header">
    <h3 class="card-title" id="activity-title">${lang === 'en' ? 'Activity' : 'Atividade'}</h3>
    <a class="btn btn-link btn-sm" href="#">${lang === 'en' ? 'View all' : 'Ver tudo'}</a>
  </div>
  <ul class="list list-padded">${activityList(lang)}
  </ul>
</section>`;

/** Barras do gráfico: valor relativo (0 a 1), rótulo e se é período em andamento. */
const bars: readonly { value: number; label: Localized; muted?: boolean }[] = [
  { value: 0.42, label: l('Oct', 'Out') },
  { value: 0.55, label: l('Nov', 'Nov') },
  { value: 0.48, label: l('Dec', 'Dez') },
  { value: 0.63, label: l('Jan', 'Jan') },
  { value: 0.71, label: l('Feb', 'Fev') },
  { value: 0.86, label: l('Mar', 'Mar') },
  { value: 0.4, label: l('Apr', 'Abr'), muted: true },
];

const barChart = (lang: Lang): string => `
<div class="card">
  <div class="card-body stack">
    <div>
      <p class="text-sm text-muted">${lang === 'en' ? 'Payments received per month' : 'Entradas por mês'}</p>
      <p class="title">${lang === 'en' ? '$48,230 in March, the best month of the half-year' : 'R$ 48.230 em março, o melhor mês do semestre'}</p>
    </div>
    <div class="bars" role="img" aria-label="${lang === 'en' ? 'Payments per month: October $21k, November $27k, December $24k, January $31k, February $35k, March $48k, April in progress' : 'Entradas por mês: outubro R$ 21 mil, novembro R$ 27 mil, dezembro R$ 24 mil, janeiro R$ 31 mil, fevereiro R$ 35 mil, março R$ 48 mil, abril em andamento'}" style="--h: 10rem; --gap: .75rem">
      ${bars.map((b) => `<span style="--v:${b.value}" data-label="${tr(b.label, lang)}"${b.muted ? ' data-muted' : ''}></span>`).join('')}
    </div>
  </div>
</div>`;

const progressBlock = (lang: Lang): string =>
  lang === 'en'
    ? `
<div class="stack">
  <div class="stack stack-xs">
    <p class="text-sm">Plan limit: 76 of 100 invoices</p>
    <div class="progress" role="progressbar" aria-label="Invoices used this month" aria-valuenow="76" aria-valuemin="0" aria-valuemax="100" style="--value: 76%"></div>
  </div>
  <div class="progress progress-success" role="progressbar" aria-label="Reconciliation" aria-valuenow="96" aria-valuemin="0" aria-valuemax="100" style="--value: 96%"></div>
  <div class="progress progress-warning" role="progressbar" aria-label="User limit" aria-valuenow="80" aria-valuemin="0" aria-valuemax="100" style="--value: 80%"></div>
  <div class="progress progress-danger" role="progressbar" aria-label="Storage used" aria-valuenow="97" aria-valuemin="0" aria-valuemax="100" style="--value: 97%"></div>
  <div class="cluster">
    <span class="spinner" role="status" aria-label="Loading"></span>
    <span class="spinner spinner-lg" role="status" aria-label="Loading"></span>
  </div>
  <section class="card" aria-busy="true" aria-label="Loading invoices">
    <div class="card-body stack stack-sm" aria-hidden="true">
      <div class="person"><span class="skeleton skeleton-circle w-10 h-10"></span><span class="stack stack-xs w-full"><span class="skeleton skeleton-text w-1/3"></span><span class="skeleton skeleton-text w-1/2"></span></span></div>
      <span class="skeleton h-4 w-full"></span>
      <span class="skeleton h-4 w-3/4"></span>
    </div>
  </section>
</div>`
    : `
<div class="stack">
  <div class="stack stack-xs">
    <p class="text-sm">Limite do plano: 76 de 100 cobranças</p>
    <div class="progress" role="progressbar" aria-label="Cobranças usadas no mês" aria-valuenow="76" aria-valuemin="0" aria-valuemax="100" style="--value: 76%"></div>
  </div>
  <div class="progress progress-success" role="progressbar" aria-label="Conciliação" aria-valuenow="96" aria-valuemin="0" aria-valuemax="100" style="--value: 96%"></div>
  <div class="progress progress-warning" role="progressbar" aria-label="Limite de usuários" aria-valuenow="80" aria-valuemin="0" aria-valuemax="100" style="--value: 80%"></div>
  <div class="progress progress-danger" role="progressbar" aria-label="Espaço usado" aria-valuenow="97" aria-valuemin="0" aria-valuemax="100" style="--value: 97%"></div>
  <div class="cluster">
    <span class="spinner" role="status" aria-label="Carregando"></span>
    <span class="spinner spinner-lg" role="status" aria-label="Carregando"></span>
  </div>
  <section class="card" aria-busy="true" aria-label="Carregando cobranças">
    <div class="card-body stack stack-sm" aria-hidden="true">
      <div class="person"><span class="skeleton skeleton-circle w-10 h-10"></span><span class="stack stack-xs w-full"><span class="skeleton skeleton-text w-1/3"></span><span class="skeleton skeleton-text w-1/2"></span></span></div>
      <span class="skeleton h-4 w-full"></span>
      <span class="skeleton h-4 w-3/4"></span>
    </div>
  </section>
</div>`;

const page: UiDocPage = {
  slug: 'data-display',
  group: 'components',
  order: 7,
  title: l('Tables and data', 'Tabelas e dados'),
  description: l(
    'Tables, stats, bar charts, lists, timelines, and the empty and loading states.',
    'Tabelas, indicadores, gráficos de barra, listas, linha do tempo e os estados de vazio e carregamento.',
  ),
  sections: [
    {
      id: 'table',
      title: l('Table', 'Tabela'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Wrap the \`<table class="table">\` in \`.table-wrap\`: it adds the border, the rounded corners and horizontal scrolling on phones. Inside a \`.card\`, the \`.table-wrap\` drops its own border. Use \`<th scope="col">\` and, when the table has no visible title, a \`<caption class="sr-only">\`.

            | Class | Effect |
            | --- | --- |
            | \`.num\` | Aligns to the right with fixed-width digits. Use it for amounts, quantities and numeric dates. |
            | \`.muted\` | Secondary text (payment method, date). |
            | \`.actions\` | Last column, minimal width, aligned to the right, for action buttons. |
            `,
            `
            Envolva a \`<table class="table">\` em \`.table-wrap\`: ela dá borda, cantos e rolagem horizontal no celular. Dentro de um \`.card\`, o \`.table-wrap\` não tem borda própria. Use \`<th scope="col">\` e, quando o título da tabela não está visível, um \`<caption class="sr-only">\`.

            | Classe | Efeito |
            | --- | --- |
            | \`.num\` | Alinha à direita com algarismos de largura fixa. Use em valores, quantidades e datas numéricas. |
            | \`.muted\` | Texto secundário (forma de pagamento, data). |
            | \`.actions\` | Última coluna, mínima, alinhada à direita, para botões de ação. |
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="table-wrap">
  <table class="table">
    <caption class="sr-only">Latest invoices</caption>
    <thead>
      <tr><th scope="col">Customer</th><th scope="col">Due date</th><th scope="col">Status</th><th scope="col" class="num">Amount</th></tr>
    </thead>
    <tbody>
      <tr><td>Studio Lume</td><td class="muted">Mar 10, 2026</td><td><span class="badge badge-success badge-dot">Paid</span></td><td class="num">$1,200.00</td></tr>
      <tr><td>Casa Verde</td><td class="muted">Mar 12, 2026</td><td><span class="badge badge-warning badge-dot">Due today</span></td><td class="num">$680.00</td></tr>
      <tr><td>Oficina 22</td><td class="muted">Mar 2, 2026</td><td><span class="badge badge-danger badge-dot">Overdue</span></td><td class="num">$2,450.00</td></tr>
    </tbody>
  </table>
</div>`,
            `
<div class="table-wrap">
  <table class="table">
    <caption class="sr-only">Últimas cobranças</caption>
    <thead>
      <tr><th scope="col">Cliente</th><th scope="col">Vencimento</th><th scope="col">Status</th><th scope="col" class="num">Valor</th></tr>
    </thead>
    <tbody>
      <tr><td>Studio Lume</td><td class="muted">10/03/2026</td><td><span class="badge badge-success badge-dot">Pago</span></td><td class="num">R$ 1.200,00</td></tr>
      <tr><td>Casa Verde</td><td class="muted">12/03/2026</td><td><span class="badge badge-warning badge-dot">Vence hoje</span></td><td class="num">R$ 680,00</td></tr>
      <tr><td>Oficina 22</td><td class="muted">02/03/2026</td><td><span class="badge badge-danger badge-dot">Atrasado</span></td><td class="num">R$ 2.450,00</td></tr>
    </tbody>
  </table>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'table-variants',
      title: l('Variants and selected row', 'Variantes e linha selecionada'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Combine with `table`: `table-hover` (highlights the row under the mouse, for clickable rows), `table-striped` (zebra stripes, for long dense tables), `table-compact` (less vertical space) and `table-sticky` (fixed header; limit the height of the `.table-wrap` so scrolling happens there). Mark the chosen row with `aria-selected="true"`.',
            'Combine com `table`: `table-hover` (destaca a linha sob o mouse, para linhas clicáveis), `table-striped` (zebra, para tabelas longas e densas), `table-compact` (menos espaço vertical) e `table-sticky` (cabeçalho fixo; limite a altura do `.table-wrap` para a rolagem acontecer ali). Marque a linha escolhida com `aria-selected="true"`.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="table-wrap">
  <table class="table table-hover table-compact">
    <caption class="sr-only">Customers with open invoices</caption>
    <thead><tr><th scope="col">Customer</th><th scope="col" class="num">Invoices</th><th scope="col" class="num">Open balance</th></tr></thead>
    <tbody>
      <tr><td>Padaria Aurora</td><td class="num">12</td><td class="num">$3,480.00</td></tr>
      <tr aria-selected="true"><td>Ponto Café</td><td class="num">8</td><td class="num">$412.50</td></tr>
      <tr><td>Nexo Contábil</td><td class="num">5</td><td class="num">$890.00</td></tr>
    </tbody>
  </table>
</div>`,
            `
<div class="table-wrap">
  <table class="table table-hover table-compact">
    <caption class="sr-only">Clientes com cobrança em aberto</caption>
    <thead><tr><th scope="col">Cliente</th><th scope="col" class="num">Cobranças</th><th scope="col" class="num">Em aberto</th></tr></thead>
    <tbody>
      <tr><td>Padaria Aurora</td><td class="num">12</td><td class="num">R$ 3.480,00</td></tr>
      <tr aria-selected="true"><td>Ponto Café</td><td class="num">8</td><td class="num">R$ 412,50</td></tr>
      <tr><td>Nexo Contábil</td><td class="num">5</td><td class="num">R$ 890,00</td></tr>
    </tbody>
  </table>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'full-table',
      title: l('Full table with a toolbar', 'Tabela completa com barra de ferramentas'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'The most common app composition: a card with a title and primary action, a `.toolbar` with search and filter, the table, and a `.card-footer` with the count and pagination. The `.toolbar` sits inside the card, above the `.table-wrap`.',
            'A composição mais comum de um app: um cartão com título e ação primária, uma `.toolbar` com busca e filtro, a tabela e um `.card-footer` com contagem e paginação. A `.toolbar` fica dentro do cartão, acima do `.table-wrap`.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(fullTable('en'), fullTable('pt')),
        },
      ],
    },
    {
      id: 'data-table',
      title: l('Data table: sort, select and page', 'Tabela de dados: ordenar, selecionar e paginar'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            These behaviors are in a script of their own, \`@tupik/ui/js/data\` (1.5 kB gzip). Pages without a data table do not load it, and it works with or without \`ui.js\`:

            \`\`\`js
            import '@tupik/ui/css';
            import '@tupik/ui/js/data'; // the data table
            import '@tupik/ui/js';      // only if the page also uses tabs, modals, menus...
            \`\`\`

            Without a bundler, load \`dist/data.min.js\` with \`defer\`:

            \`\`\`html
            <script src="${uiCdn('data.min.js')}" defer></script>
            \`\`\`

            Then put \`data-tk-table\` on the table. The rest is markup:

            | Write | What the script does |
            | --- | --- |
            | \`<button class="th-sort" data-sort="amount">\` in a \`th\` | Goes through ascending, descending and the original order. Keeps \`aria-sort\` on the \`th\`, sorts the rows and announces it. |
            | \`data-value\` on a \`td\` | Sorts by this value instead of the text: a number with a dot (\`1200.50\`) or an ISO date (\`2026-03-10\`). \`data-sort-value\` wins over it. |
            | \`data-key\` on a \`tr\` and a checkbox with \`data-tk-select\` in it | Keeps \`aria-selected\` on the row. |
            | A checkbox with \`data-tk-select\` in the \`thead\` | Selects all the rows, except disabled boxes and hidden rows. Shows the mixed state when only some are selected. |
            | \`.table-bulk-bar\` with \`data-tk-for="<table id>"\` and \`hidden\` | Shows up while there is a selection. \`[data-selected-count]\` in it receives the number. |
            | \`.pagination\` with \`data-tk-for="<table id>"\` | See the remote mode below. In a local table, the links are plain links. |

            Text cells sort with the \`lang\` of the page, and amounts and percentages in that format are read as numbers. Dates written for people need \`data-value\`. Empty cells stay at the end in both directions.
            `,
            `
            Estes comportamentos ficam num script próprio, \`@tupik/ui/js/data\` (1,5 kB gzip). Páginas sem tabela de dados não o carregam, e ele funciona com ou sem o \`ui.js\`:

            \`\`\`js
            import '@tupik/ui/css';
            import '@tupik/ui/js/data'; // a tabela de dados
            import '@tupik/ui/js';      // só se a página também usa abas, modais, menus...
            \`\`\`

            Sem bundler, carregue o \`dist/data.min.js\` com \`defer\`:

            \`\`\`html
            <script src="${uiCdn('data.min.js')}" defer></script>
            \`\`\`

            Depois, ponha \`data-tk-table\` na tabela. O resto é marcação:

            | Escreva | O que o script faz |
            | --- | --- |
            | \`<button class="th-sort" data-sort="amount">\` num \`th\` | Passa por crescente, decrescente e ordem original. Mantém o \`aria-sort\` no \`th\`, ordena as linhas e anuncia. |
            | \`data-value\` num \`td\` | Ordena por este valor em vez do texto: número com ponto (\`1200.50\`) ou data ISO (\`2026-03-10\`). \`data-sort-value\` ganha dele. |
            | \`data-key\` num \`tr\` e, dentro dele, uma caixa com \`data-tk-select\` | Mantém o \`aria-selected\` na linha. |
            | Uma caixa com \`data-tk-select\` no \`thead\` | Seleciona todas as linhas, menos caixas desabilitadas e linhas escondidas. Mostra o estado misto quando só parte está selecionada. |
            | \`.table-bulk-bar\` com \`data-tk-for="<id da tabela>"\` e \`hidden\` | Aparece enquanto há seleção. O \`[data-selected-count]\` dentro dela recebe o número. |
            | \`.pagination\` com \`data-tk-for="<id da tabela>"\` | Veja o modo remoto abaixo. Numa tabela local, os links são links comuns. |

            Células de texto são ordenadas pelo \`lang\` da página, e valores e percentuais nesse formato são lidos como número. Datas escritas para pessoas precisam de \`data-value\`. Células vazias ficam no fim nos dois sentidos.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(dataTable('en'), dataTable('pt')),
        },
      ],
    },
    {
      id: 'data-table-events',
      title: l('Events and the remote mode', 'Eventos e o modo remoto'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            The events are fired on the table and bubble:

            | Event | \`event.detail\` | When |
            | --- | --- | --- |
            | \`tupik:sort\` | \`{ column, direction }\`: the \`data-sort\` of the button, and \`ascending\`, \`descending\` or \`none\` | Every click on a \`.th-sort\`, local or remote |
            | \`tupik:selection\` | \`{ keys }\`: the \`data-key\` of the selected rows | When a person changes a box |
            | \`tupik:page\` | \`{ page }\`: a number | A page link in a remote table |

            With \`data-tk-table="remote"\` your code owns the data: a sort does not move the rows, and a page link does not navigate. The page of a link is its \`data-page\` or, without it, the number in its text; \`data-page="prev"\` and \`data-page="next"\` count from the link with \`aria-current="page"\`, so mark the first one in your HTML. The script then moves \`aria-current\` and turns \`prev\` and \`next\` off (\`aria-disabled="true"\`) when no link has a page further that way: in a long list, keep the first and the last page in it. Keep a real \`href\`: it serves people without JavaScript and Ctrl+click.

            You do not have to draw the pagination again: the script keeps the current page in \`data-page\` on the \`.pagination\`, so previous and next go on through the pages a shortened list (\`1 2 3 … 9\`) has no link for. On such a page no link is marked. To show its number, draw the links again when \`tupik:page\` arrives and mark the current one with \`aria-current="page"\`: a marked link always wins over the stored page. Do the same when your code goes back to page 1, after a new filter for instance.

            Two quick clicks start two requests, and the first answer may arrive last. Cancel the previous one with an \`AbortController\`, as in this example:
            `,
            `
            Os eventos são disparados na tabela e sobem pela página:

            | Evento | \`event.detail\` | Quando |
            | --- | --- | --- |
            | \`tupik:sort\` | \`{ column, direction }\`: o \`data-sort\` do botão e \`ascending\`, \`descending\` ou \`none\` | Todo clique num \`.th-sort\`, local ou remoto |
            | \`tupik:selection\` | \`{ keys }\`: o \`data-key\` das linhas selecionadas | Quando a pessoa muda uma caixa |
            | \`tupik:page\` | \`{ page }\`: um número | Um link de página numa tabela remota |

            Com \`data-tk-table="remote"\` os dados são do seu código: ordenar não move as linhas, e um link de página não navega. A página de um link é o seu \`data-page\` ou, sem ele, o número do texto; \`data-page="prev"\` e \`data-page="next"\` contam a partir do link com \`aria-current="page"\`, então marque o primeiro no seu HTML. Daí em diante o script move o \`aria-current\` e desliga \`prev\` e \`next\` (\`aria-disabled="true"\`) quando nenhum link tem página adiante naquele lado: numa lista longa, mantenha nela a primeira e a última página. Mantenha um \`href\` real: ele serve a quem está sem JavaScript e ao Ctrl+clique.

            Redesenhar a paginação não é obrigatório: o script guarda a página atual em \`data-page\` na \`.pagination\`, e assim anterior e próxima seguem pelas páginas sem link de uma lista encurtada (\`1 2 3 … 9\`). Numa página dessas, nenhum link fica marcado. Para mostrar o número dela, redesenhe os links quando o \`tupik:page\` chegar e marque o atual com \`aria-current="page"\`: um link marcado sempre ganha da página guardada. Faça o mesmo quando o seu código voltar à página 1, por exemplo depois de um filtro novo.

            Dois cliques rápidos abrem duas requisições, e a primeira resposta pode chegar por último. Cancele a anterior com um \`AbortController\`, como neste exemplo:
            `,
          ),
        },
        { kind: 'code', lang: 'js', code: REMOTE_CODE },
        {
          kind: 'md',
          text: l(
            `
            - **Selection is what is on screen.** When you replace the rows, the count, the bar and the header box follow, with no event. To keep a selection across pages, store the keys yourself and send the rows back with those boxes \`checked\`.
            - **Changing a box from code** fires nothing in the browser: dispatch \`new Event('change', { bubbles: true })\` on it.
            - **States.** While loading, set \`aria-busy="true"\` and use a \`.loading-region\` ([Loading](/ui/docs/loading/)); with no rows, show an \`.empty\`; on failure, an \`alert-danger\` with a way to try again.
            - **Hiding rows with \`hidden\`** does not wake the script: the header box is updated at the next change of a box or of the rows. To filter, take the rows out or dispatch \`change\` on a box.
            - **Browsers.** Chrome 85, Safari 14 and Firefox 119, or later.
            - **One row per record.** A detail row between two records is sorted as a record. For many rows, use the remote mode.
            - **Next to the sort of \`ui.js\`.** \`th[data-sortable]\` belongs to \`ui.js\` and \`.th-sort\` to this script; each one ignores the other, so both kinds of table can be on a page. Do not mix them in one table.
            `,
            `
            - **A seleção é o que está na tela.** Quando você troca as linhas, a contagem, a barra e a caixa do cabeçalho acompanham, sem evento. Para manter a seleção entre páginas, guarde as chaves e devolva as linhas com essas caixas \`checked\`.
            - **Mudar uma caixa por código** não dispara nada no navegador: dispare \`new Event('change', { bubbles: true })\` nela.
            - **Estados.** Carregando, ponha \`aria-busy="true"\` e use uma \`.loading-region\` ([Carregamento](/ui/docs/loading/)); sem linhas, mostre um \`.empty\`; na falha, um \`alert-danger\` com como tentar de novo.
            - **Esconder linhas com \`hidden\`** não acorda o script: a caixa do cabeçalho é atualizada na próxima mudança de uma caixa ou das linhas. Para filtrar, tire as linhas ou dispare \`change\` numa caixa.
            - **Navegadores.** Chrome 85, Safari 14 e Firefox 119, ou mais novos.
            - **Uma linha por registro.** Uma linha de detalhe entre dois registros é ordenada como um registro. Com muitas linhas, use o modo remoto.
            - **Ao lado da ordenação do \`ui.js\`.** \`th[data-sortable]\` é do \`ui.js\` e \`.th-sort\` é deste script; um ignora o outro, então os dois tipos de tabela cabem na mesma página. Não misture os dois numa tabela só.
            `,
          ),
        },
      ],
    },
    {
      id: 'table-layout',
      title: l('Density, sticky parts and phones', 'Densidade, partes fixas e celular'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            CSS only, for any \`.table\`. The example above uses most of them:

            | Attribute | On | Effect |
            | --- | --- | --- |
            | \`data-density="compact"\` | the table | Less vertical space, like \`table-compact\`. |
            | \`data-align="center"\` or \`"end"\` | a cell | Aligns that cell. For amounts keep \`.num\`. |
            | \`data-sticky-header\` | the table | The header stays while the rows scroll. Limit the height of the \`.table-wrap\`. |
            | \`data-sticky-col\` | every cell of one column, header included | The column stays in a horizontal scroll, from 40rem up. On a phone it would take the screen, so it scrolls with the rest. |
            | \`data-responsive\` | the table | Below 40rem each row becomes a block, and \`data-label\` on a \`td\` writes the column name before the value. Sort buttons and the header box stay on top. |

            The blocks come from the same table: do not write a second list for phones. Some browsers stop announcing a table as a table when its display changes, which is why each value needs its \`data-label\`.
            `,
            `
            Só CSS, para qualquer \`.table\`. O exemplo acima usa quase todos:

            | Atributo | Em | Efeito |
            | --- | --- | --- |
            | \`data-density="compact"\` | a tabela | Menos espaço vertical, como \`table-compact\`. |
            | \`data-align="center"\` ou \`"end"\` | uma célula | Alinha essa célula. Para valores, continue com \`.num\`. |
            | \`data-sticky-header\` | a tabela | O cabeçalho fica enquanto as linhas rolam. Limite a altura do \`.table-wrap\`. |
            | \`data-sticky-col\` | toda célula de uma coluna, cabeçalho incluído | A coluna fica na rolagem horizontal, a partir de 40rem. No celular ela tomaria a tela, então rola com o resto. |
            | \`data-responsive\` | a tabela | Abaixo de 40rem cada linha vira um bloco, e o \`data-label\` do \`td\` escreve o nome da coluna antes do valor. Os botões de ordenar e a caixa do cabeçalho ficam no topo. |

            Os blocos saem da mesma tabela: não escreva uma segunda lista para o celular. Alguns navegadores deixam de anunciar a tabela como tabela quando o display muda, e por isso cada valor precisa do seu \`data-label\`.
            `,
          ),
        },
      ],
    },
    {
      id: 'stats',
      title: l('Stats', 'Indicadores (stat)'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.stat` shows a number with a label. `.stat-value` accepts a `<small>` for the cents or the unit. `.stat-footer` carries the context, and `.stat-delta` with `data-trend="up"` (green) or `"down"` (red) shows the change; without `data-trend` it stays neutral. The arrow is drawn by CSS.\n\nCareful: "going up" is not always good. The arrow follows the direction of the number and the color follows the effect: add `data-tone="good"`, `"bad"` or `"neutral"` when they differ (late payments falling: `data-trend="down" data-tone="good"`).',
            '`.stat` mostra um número com rótulo. `.stat-value` aceita um `<small>` para os centavos ou a unidade. `.stat-footer` leva o contexto, e `.stat-delta` com `data-trend="up"` (verde) ou `"down"` (vermelho) mostra a variação; sem `data-trend` ele fica neutro. A seta é desenhada pelo CSS. Atenção: "subiu" nem sempre é bom. A seta segue a direção do número e a cor segue o efeito: acrescente `data-tone="good"`, `"bad"` ou `"neutral"` quando os dois não coincidirem (inadimplência caindo: `data-trend="down" data-tone="good"`).',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<div class="stat">
  <span class="stat-label">Received in March</span>
  <span class="stat-value">$48,230<small>.00</small></span>
  <span class="stat-footer"><span class="stat-delta" data-trend="up">12.4%</span> vs. February</span>
</div>
<div class="stat">
  <span class="stat-label">Late payments</span>
  <span class="stat-value">2.1%</span>
  <span class="stat-footer"><span class="stat-delta" data-trend="down" data-tone="good">0.8 pp</span> this month</span>
</div>
<div class="stat">
  <span class="stat-label">To receive</span>
  <span class="stat-value">38</span>
  <span class="stat-footer"><span class="stat-delta">open</span></span>
</div>`,
            `
<div class="stat">
  <span class="stat-label">Recebido em março</span>
  <span class="stat-value">R$ 48.230<small>,00</small></span>
  <span class="stat-footer"><span class="stat-delta" data-trend="up">12,4%</span> vs. fevereiro</span>
</div>
<div class="stat">
  <span class="stat-label">Inadimplência</span>
  <span class="stat-value">2,1%</span>
  <span class="stat-footer"><span class="stat-delta" data-trend="down" data-tone="good">0,8 pp</span> no mês</span>
</div>
<div class="stat">
  <span class="stat-label">A receber</span>
  <span class="stat-value">38</span>
  <span class="stat-footer"><span class="stat-delta">abertas</span></span>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'stat-group',
      title: l('Stat group', 'Grupo de indicadores'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.stat-group` joins several `.stat` items into a single strip, separated by thin lines and without a card around each one. It is the top of any dashboard. The columns adjust to the available width.',
            '`.stat-group` junta vários `.stat` numa faixa única, separados por linhas finas e sem um cartão em volta de cada um. É o topo de qualquer painel. As colunas se ajustam à largura disponível.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<section class="stat-group" aria-label="Indicators for the month">
  <div class="stat"><span class="stat-label">Received</span><span class="stat-value">$48,230</span><span class="stat-footer"><span class="stat-delta" data-trend="up">12.4%</span> vs. February</span></div>
  <div class="stat"><span class="stat-label">To receive</span><span class="stat-value">$12,910</span><span class="stat-footer"><span class="stat-delta">38 open</span></span></div>
  <div class="stat"><span class="stat-label">Average ticket</span><span class="stat-value">$318<small>.40</small></span><span class="stat-footer"><span class="stat-delta" data-trend="up">3.1%</span> vs. February</span></div>
  <div class="stat"><span class="stat-label">Late payments</span><span class="stat-value">2.1%</span><span class="stat-footer"><span class="stat-delta" data-trend="down" data-tone="good">0.8 pp</span> this month</span></div>
</section>`,
            `
<section class="stat-group" aria-label="Indicadores do mês">
  <div class="stat"><span class="stat-label">Recebido</span><span class="stat-value">R$ 48.230</span><span class="stat-footer"><span class="stat-delta" data-trend="up">12,4%</span> vs. fevereiro</span></div>
  <div class="stat"><span class="stat-label">A receber</span><span class="stat-value">R$ 12.910</span><span class="stat-footer"><span class="stat-delta">38 abertas</span></span></div>
  <div class="stat"><span class="stat-label">Ticket médio</span><span class="stat-value">R$ 318<small>,40</small></span><span class="stat-footer"><span class="stat-delta" data-trend="up">3,1%</span> vs. fevereiro</span></div>
  <div class="stat"><span class="stat-label">Inadimplência</span><span class="stat-value">2,1%</span><span class="stat-footer"><span class="stat-delta" data-trend="down" data-tone="good">0,8 pp</span> no mês</span></div>
</section>`,
          ),
        },
      ],
    },
    {
      id: 'bars',
      title: l('Bar chart', 'Gráfico de barras'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'A simple chart made with CSS only, for trends and quick comparisons. Each `<span>` is a bar: `--v` goes from 0 to 1 (share of the height), `data-label` writes the label underneath and `data-muted` fades the bar (a period in progress or a projection). `--h` sets the total height and `--gap` the space between bars.\n\nA chart like this has no axes, so **write the values as text** next to it (a `stat` or a caption) and give it `role="img"` with an `aria-label` that sums up the reading. For charts with axes, series and tooltips, use a charting library.',
            'Gráfico simples só com CSS, para tendência e comparação rápida. Cada `<span>` é uma barra: `--v` vai de 0 a 1 (proporção da altura), `data-label` escreve o rótulo embaixo e `data-muted` deixa a barra esmaecida (período em andamento ou projeção). `--h` muda a altura total e `--gap` o espaço entre barras.\n\nComo o gráfico não tem eixos, **escreva os valores em texto** perto dele (um `stat` ou uma legenda) e dê `role="img"` com `aria-label` resumindo a leitura. Para gráficos com eixos, séries e tooltips, use uma biblioteca de gráficos.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(barChart('en'), barChart('pt')),
        },
      ],
    },
    {
      id: 'lists',
      title: l('Lists', 'Listas'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.list` stacks rows separated by dividers. Each `.list-item` is a flex row; `.list-item-main` takes the leftover space and lets the text truncate with `min-width: 0`. Inside a card, use `.list-padded` to add side margins; with `.list-interactive` the rows react to the mouse (use it when the whole row is a link or button).',
            '`.list` empilha linhas com divisor. Cada `.list-item` é uma linha flex; `.list-item-main` ocupa o espaço que sobra e deixa o texto truncar com `min-width: 0`. Dentro de um cartão, use `.list-padded` para dar margem lateral; com `.list-interactive` as linhas reagem ao mouse (use quando a linha inteira é um link ou botão).',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(activityCard('en'), activityCard('pt')),
        },
      ],
    },
    {
      id: 'dl',
      title: l('Label and value pairs', 'Pares rótulo e valor'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'For the details of one record (a customer profile, an invoice summary). Use `<dl class="dl">` with one `<div>` per pair. On phones the label and value stack; from medium screens up they sit side by side.',
            'Para detalhes de um registro (ficha do cliente, resumo de cobrança). Use `<dl class="dl">` com um `<div>` por par. No celular rótulo e valor ficam empilhados; a partir de telas médias ficam lado a lado.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="card">
  <dl class="dl card-body">
    <div><dt>Customer</dt><dd>Studio Lume Ltd.</dd></div>
    <div><dt>Tax ID</dt><dd>12.345.678/0001-90</dd></div>
    <div><dt>Plan</dt><dd>Business, $129.00 per month</dd></div>
    <div><dt>Next invoice</dt><dd>Apr 10, 2026</dd></div>
  </dl>
</div>`,
            `
<div class="card">
  <dl class="dl card-body">
    <div><dt>Cliente</dt><dd>Studio Lume Ltda.</dd></div>
    <div><dt>CNPJ</dt><dd>12.345.678/0001-90</dd></div>
    <div><dt>Plano</dt><dd>Negócio, R$ 129,00 por mês</dd></div>
    <div><dt>Próxima cobrança</dt><dd>10/04/2026</dd></div>
  </dl>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'timeline',
      title: l('Timeline', 'Linha do tempo'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Use `<ol class="timeline">` with a `<time>` and one text per item. Put the most recent first for an activity log, and the oldest first for a process with steps (order, payment, delivery).',
            'Use `<ol class="timeline">` com `<time>` e um texto por item. Coloque o mais recente primeiro quando for um registro de atividades, e o mais antigo primeiro quando for um processo com etapas (pedido, pagamento, entrega).',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<ol class="timeline">
  <li><time datetime="2026-03-10T14:40">Mar 10, 2:40 PM</time><p>Pix payment received and the invoice closed automatically.</p></li>
  <li><time datetime="2026-03-10T09:12">Mar 10, 9:12 AM</time><p>Invoice for $1,200.00 issued to Studio Lume.</p></li>
  <li><time datetime="2026-03-07T08:00">Mar 7, 8:00 AM</time><p>Reminder sent by WhatsApp.</p></li>
</ol>`,
            `
<ol class="timeline">
  <li><time datetime="2026-03-10T14:40">10/03, 14:40</time><p>Pix recebido e cobrança baixada automaticamente.</p></li>
  <li><time datetime="2026-03-10T09:12">10/03, 09:12</time><p>Cobrança de R$ 1.200,00 emitida para Studio Lume.</p></li>
  <li><time datetime="2026-03-07T08:00">07/03, 08:00</time><p>Lembrete enviado por WhatsApp.</p></li>
</ol>`,
          ),
        },
      ],
    },
    {
      id: 'empty',
      title: l('Empty state', 'Estado vazio'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.empty` fills the spot of a list or table when there is no data. Say what is missing and offer the next step (a button). With `empty-dashed` it becomes a dashed area, good for "drop files here" or a first use. A search with no results is another case: suggest clearing the filter.',
            '`.empty` ocupa o lugar da lista ou tabela quando não há dados. Diga o que falta e ofereça o próximo passo (um botão). Com `empty-dashed` ele vira uma área tracejada, boa para "arraste arquivos aqui" ou para o primeiro uso. Resultado de busca sem itens é outro caso: sugira limpar o filtro.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="empty empty-dashed">
  <span class="empty-icon">${icons.inbox}</span>
  <h3 class="empty-title">No invoices yet</h3>
  <p class="empty-text">Create the first invoice and the customer gets the payment link by email and WhatsApp.</p>
  <button class="btn btn-primary" type="button">${icons.plus}New invoice</button>
</div>`,
            `
<div class="empty empty-dashed">
  <span class="empty-icon">${icons.inbox}</span>
  <h3 class="empty-title">Nenhuma cobrança ainda</h3>
  <p class="empty-text">Crie a primeira cobrança e o cliente recebe o link de pagamento por e-mail e WhatsApp.</p>
  <button class="btn btn-primary" type="button">${icons.plus}Nova cobrança</button>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'progress',
      title: l('Progress, spinner and skeleton', 'Progresso, rodinha e esqueleto'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            **Progress** (\`.progress\`): set \`--value\` as a percentage and use \`role="progressbar"\` with \`aria-valuenow\`, \`aria-valuemin\`, \`aria-valuemax\` and a name. Variants: \`progress-success\`, \`progress-warning\`, \`progress-danger\`. \`--h\` changes the thickness.

            **Spinner** (\`.spinner\`, \`spinner-lg\`) for short waits without predictable content. **Skeleton** (\`.skeleton\`) mimics the shape of the content that is about to arrive; use \`skeleton-text\` for text lines and \`skeleton-circle\` for avatars. Regions that are loading take \`aria-busy="true"\` and a name on an element that has a role, such as a \`<section>\`: an \`aria-label\` on a plain \`<div>\` is not read. For the ring with a visible text, and for the page bar, see [Loading](/ui/docs/loading/).
            `,
            `
            **Progresso** (\`.progress\`): defina \`--value\` em porcentagem e use \`role="progressbar"\` com \`aria-valuenow\`, \`aria-valuemin\`, \`aria-valuemax\` e um nome. Variantes: \`progress-success\`, \`progress-warning\`, \`progress-danger\`. \`--h\` muda a espessura.

            **Rodinha** (\`.spinner\`, \`spinner-lg\`) para esperas curtas e sem conteúdo previsível. **Esqueleto** (\`.skeleton\`) imita a forma do conteúdo que vai chegar; use \`skeleton-text\` para linhas de texto e \`skeleton-circle\` para avatares. Regiões em carregamento levam \`aria-busy="true"\` e um nome num elemento que tem papel, como uma \`<section>\`: um \`aria-label\` numa \`<div>\` comum não é lido. Para o anel com texto visível e para a barra da página, veja [Carregamento](/ui/docs/loading/).
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(progressBlock('en'), progressBlock('pt')),
        },
      ],
    },
    progressIndeterminateSection,
    {
      id: 'rules',
      title: l('Rules', 'Regras'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - Align numbers to the right with \`.num\` (which turns on \`tabular-nums\`), and the column header too. Text stays on the left.
            - Format money for the locale of the page and keep one format per table: \`$1,234.56\` in English, \`R$ 1.234,56\` in pt-BR. Never mix formats in the same table.
            - Every list and table needs an **empty state** (\`.empty\` with the next step) and a **loading state** (\`.skeleton\` with \`aria-busy="true"\`). A spinner alone does not replace the skeleton in a table.
            - Do not use a table for layout. Real data with rows and columns uses \`<table>\`; simple pairs use \`.dl\`; items with an action use \`.list\`.
            - Every row needs a name for screen reader users: icon-only buttons take an \`aria-label\` with the item's name ("Actions for Casa Verde").
            - Never show status by color alone: use a \`badge\` with text ("Overdue"), not just the colored dot.
            - Show at most 4 stats per strip. More than that is noise; move the rest to a report.
            - A bar chart without a text equivalent is inaccessible: write the main number next to it and describe the chart in \`aria-label\`.
            - Wide tables scroll inside \`.table-wrap\`; never let the whole page scroll sideways.
            `,
            `
            - Alinhe números à direita com \`.num\` (que liga \`tabular-nums\`) e o cabeçalho da coluna também. Texto fica à esquerda.
            - Formate moeda em pt-BR: \`R$ 1.234,56\`, ponto no milhar e vírgula nos centavos. Datas como \`10/03/2026\` e percentuais como \`2,1%\`. Nunca misture formatos na mesma tabela.
            - Toda lista e toda tabela precisa de um **estado vazio** (\`.empty\` com o próximo passo) e de um **estado de carregamento** (\`.skeleton\` com \`aria-busy="true"\`). Spinner sozinho não substitui o esqueleto numa tabela.
            - Não use tabela para layout. Dados com linhas e colunas de verdade usam \`<table>\`; pares simples usam \`.dl\`; itens com ação usam \`.list\`.
            - Cada linha precisa de um nome para quem usa leitor de tela: botões só de ícone levam \`aria-label\` com o nome do item ("Ações de Casa Verde").
            - Status nunca só por cor: use \`badge\` com texto ("Atrasado"), não apenas o ponto colorido.
            - Mostre no máximo 4 indicadores por faixa. Mais que isso vira ruído; leve o resto para um relatório.
            - Gráfico de barras sem texto equivalente é inacessível: escreva o número principal ao lado e descreva o gráfico em \`aria-label\`.
            - Tabelas largas rolam dentro de \`.table-wrap\`; nunca deixe a página inteira rolar na horizontal.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
