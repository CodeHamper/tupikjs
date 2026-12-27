import { l } from '../../i18n';
import { carousel } from '../app-components';
import { icons } from '../snippets';
import { t, type UiCatalogEntry } from './types';

/** Dados: cartões, avatares, pessoas, indicadores, tabelas, listas, progresso e estados de carregamento. */

const entries: readonly UiCatalogEntry[] = [
  {
    id: 'card',
    name: l('Card', 'Cartão'),
    text: l('A surface with an optional header, body and footer, each one a plain block.', 'Uma superfície com cabeçalho, corpo e rodapé opcionais, cada um deles um bloco simples.'),
    covers: ['card'],
    section: 'anatomy',
    size: 'wide',
    layout: 'block',
    html: (lang) => `
<article class="card max-w-md">
  <div class="card-header">
    <div>
      <h3 class="card-title">${t(lang, 'Invoices this month', 'Cobranças do mês')}</h3>
      <p class="card-description">${t(lang, 'November 2026', 'Novembro de 2026')}</p>
    </div>
    <span class="badge badge-success">${t(lang, 'On track', 'Em dia')}</span>
  </div>
  <div class="card-body">
    <p>${t(lang, 'You received <strong>$8,420.00</strong> from 32 customers. 4 invoices are due this week.', 'Você recebeu <strong>R$ 8.420,00</strong> de 32 clientes. Faltam 4 cobranças a vencer nesta semana.')}</p>
  </div>
  <div class="card-footer">
    <button class="btn btn-sm" type="button">${t(lang, 'Export', 'Exportar')}</button>
    <button class="btn btn-primary btn-sm" type="button">${t(lang, 'View invoices', 'Ver cobranças')}</button>
  </div>
</article>`,
  },
  {
    id: 'card-variants',
    name: l('Card variants', 'Variantes do cartão'),
    text: l('Surface and density change with one class: muted, elevated or highlighted.', 'Superfície e densidade mudam com uma classe: discreto, elevado ou em destaque.'),
    covers: ['card'],
    section: 'modifiers',
    size: 'full',
    layout: 'block',
    html: (lang) => `
<div class="grid gap-4 md:grid-cols-3">
  <div class="card card-muted">
    <div class="card-body">
      <h3 class="card-title">${t(lang, 'Muted', 'Discreto')}</h3>
      <p class="card-description">${t(lang, 'Secondary information.', 'Informação secundária.')}</p>
    </div>
  </div>
  <div class="card card-elevated">
    <div class="card-body">
      <h3 class="card-title">${t(lang, 'Elevated', 'Elevado')}</h3>
      <p class="card-description">${t(lang, 'One item that stands out from the page.', 'Um item que se destaca da página.')}</p>
    </div>
  </div>
  <div class="card card-highlight">
    <div class="card-body">
      <h3 class="card-title">${t(lang, 'Highlight', 'Destaque')}</h3>
      <p class="card-description">${t(lang, 'Recommended plan.', 'Plano recomendado.')}</p>
    </div>
  </div>
</div>`,
  },
  {
    id: 'card-interactive',
    name: l('Clickable card', 'Cartão clicável'),
    text: l('The whole card leads to a page through one link that covers it.', 'O cartão inteiro leva a uma página por meio de um link que o cobre.'),
    covers: ['card'],
    section: 'clickable',
    size: 'wide',
    layout: 'block',
    html: (lang) => `
<div class="grid gap-4 md:grid-cols-2">
  <article class="card card-interactive">
    <div class="card-body stack stack-sm">
      <span class="icon-box">${icons.chart}</span>
      <h3 class="card-title"><a class="card-link" href="#c-card-interactive">${t(lang, 'Financial report', 'Relatório financeiro')}</a></h3>
      <p class="card-description">${t(lang, 'Revenue, expenses and late payments by period.', 'Receitas, despesas e inadimplência por período.')}</p>
    </div>
  </article>
  <article class="card card-interactive">
    <div class="card-body stack stack-sm">
      <span class="icon-box">${icons.users}</span>
      <h3 class="card-title"><a class="card-link" href="#c-card-interactive">${t(lang, 'Team and permissions', 'Equipe e permissões')}</a></h3>
      <p class="card-description">${t(lang, 'Invite people and decide what each one can see.', 'Convide pessoas e defina o que cada uma pode ver.')}</p>
    </div>
  </article>
</div>`,
  },
  {
    id: 'icon-box',
    name: l('Icon box', 'Caixa de ícone'),
    text: l('An icon in a tinted box for feature cards, in three tones and two sizes.', 'Um ícone numa caixa tingida para cartões de recurso, em três tons e dois tamanhos.'),
    covers: ['icon-box'],
    section: 'icon-box',
    html: () => `
<span class="icon-box">${icons.chart}</span>
<span class="icon-box icon-box-lg">${icons.users}</span>
<span class="icon-box icon-box-solid">${icons.wallet}</span>
<span class="icon-box icon-box-neutral">${icons.bell}</span>`,
  },
  {
    id: 'avatars',
    name: l('Avatars and presence', 'Avatares e presença'),
    text: l('Initials in five sizes, a square for companies, and a group that overlaps people.', 'Iniciais em cinco tamanhos, um quadrado para empresas e um grupo com pessoas sobrepostas.'),
    covers: ['avatar', 'avatar-group'],
    section: 'avatars',
    size: 'wide',
    html: (lang) => `
<span class="avatar avatar-xs">AL</span>
<span class="avatar avatar-sm">JP</span>
<span class="avatar">MS</span>
<span class="avatar avatar-lg avatar-accent">RC</span>
<span class="avatar avatar-lg avatar-square" aria-label="${t(lang, 'Boa Massa Bakery', 'Boa Massa Padaria')}">BM</span>
<span class="avatar avatar-lg">
  MS
  <span class="avatar-status"></span>
</span>
<span class="text-sm">${t(lang, 'Marta, online', 'Marta, online')}</span>
<div class="avatar-group" role="group" aria-label="${t(lang, 'Project team: Ana, João, Marta and 3 more people', 'Equipe do projeto: Ana, João, Marta e mais 3 pessoas')}">
  <span class="avatar avatar-sm">AL</span>
  <span class="avatar avatar-sm avatar-accent">JP</span>
  <span class="avatar avatar-sm avatar-neutral">MS</span>
  <span class="avatar avatar-sm">+3</span>
</div>`,
  },
  {
    id: 'person',
    name: l('Person', 'Pessoa'),
    text: l('A name and a line of detail beside an avatar, cut with an ellipsis when long.', 'Um nome e uma linha de detalhe ao lado do avatar, cortados com reticências quando são longos.'),
    covers: ['person'],
    section: 'person',
    layout: 'block',
    html: (lang) => `
<div class="card max-w-md">
  <div class="card-body stack">
    <div class="person">
      <span class="avatar">AL</span>
      <div>
        <p class="person-name">Ana Lima</p>
        <p class="person-meta">${t(lang, 'Finance, last seen today', 'Financeiro, último acesso hoje')}</p>
      </div>
    </div>
    <div class="person">
      <span class="avatar avatar-accent">JP</span>
      <div>
        <p class="person-name">João Pereira</p>
        <p class="person-meta">${t(lang, 'Customer support, last seen yesterday', 'Atendimento, último acesso ontem')}</p>
      </div>
    </div>
  </div>
</div>`,
  },
  {
    id: 'stat',
    name: l('Stat', 'Indicador'),
    text: l('A number with its label and the change against the previous period, signed in the text.', 'Um número com o rótulo e a variação em relação ao período anterior, com o sinal no texto.'),
    covers: ['stat'],
    section: 'stats',
    layout: 'block',
    html: (lang) => `
<div class="stat">
  <span class="stat-label">${t(lang, 'Received in March', 'Recebido em março')}</span>
  <span class="stat-value">${t(lang, '$48,230<small>.00</small>', 'R$ 48.230<small>,00</small>')}</span>
  <span class="stat-footer"><span class="stat-delta" data-trend="up">${t(lang, '+12.4%', '+12,4%')}</span> ${t(lang, 'vs. February', 'vs. fevereiro')}</span>
</div>`,
  },
  {
    id: 'stat-group',
    name: l('Stat group', 'Grupo de indicadores'),
    text: l('Up to four stats in a strip, each with its tone: good, bad or neutral.', 'Até quatro indicadores numa faixa, cada um com seu tom: bom, ruim ou neutro.'),
    covers: ['stat-group', 'stat'],
    section: 'stat-group',
    size: 'full',
    layout: 'block',
    html: (lang) => `
<section class="stat-group" aria-label="${t(lang, 'Indicators for the month', 'Indicadores do mês')}">
  <div class="stat"><span class="stat-label">${t(lang, 'Received', 'Recebido')}</span><span class="stat-value">${t(lang, '$48,230', 'R$ 48.230')}</span><span class="stat-footer"><span class="stat-delta" data-trend="up">${t(lang, '+12.4%', '+12,4%')}</span> ${t(lang, 'vs. February', 'vs. fevereiro')}</span></div>
  <div class="stat"><span class="stat-label">${t(lang, 'To receive', 'A receber')}</span><span class="stat-value">${t(lang, '$12,910', 'R$ 12.910')}</span><span class="stat-footer"><span class="stat-delta">${t(lang, '38 open', '38 abertas')}</span></span></div>
  <div class="stat"><span class="stat-label">${t(lang, 'Average ticket', 'Ticket médio')}</span><span class="stat-value">${t(lang, '$318<small>.40</small>', 'R$ 318<small>,40</small>')}</span><span class="stat-footer"><span class="stat-delta" data-trend="up">${t(lang, '+3.1%', '+3,1%')}</span> ${t(lang, 'vs. February', 'vs. fevereiro')}</span></div>
  <div class="stat"><span class="stat-label">${t(lang, 'Late payments', 'Inadimplência')}</span><span class="stat-value">2.1%</span><span class="stat-footer"><span class="stat-delta" data-trend="down" data-tone="good">${t(lang, '-0.8 pp', '-0,8 pp')}</span> ${t(lang, 'this month', 'no mês')}</span></div>
</section>`,
  },
  {
    id: 'table',
    name: l('Sortable table with toolbar', 'Tabela ordenável com barra de ferramentas'),
    text: l('Sort by the headers that have a button, filter above, and a selected row.', 'Ordene pelos cabeçalhos com botão, filtre acima e veja a linha selecionada.'),
    covers: ['table', 'toolbar'],
    section: 'full-table',
    size: 'full',
    layout: 'block',
    html: (lang) => `
<section class="card" aria-labelledby="cat-table-title">
  <div class="card-header">
    <div>
      <h3 class="card-title" id="cat-table-title">${t(lang, 'March invoices', 'Cobranças de março')}</h3>
      <p class="card-description">${t(lang, '4 invoices, $5,220.00 in total', '4 cobranças, R$ 5.220,00 no total')}</p>
    </div>
    <button class="btn btn-primary btn-sm" type="button">${icons.plus}${t(lang, 'New invoice', 'Nova cobrança')}</button>
  </div>
  <div class="toolbar">
    <div class="input-icon">
      ${icons.search}
      <input class="input input-sm" type="search" placeholder="${t(lang, 'Filter by customer', 'Filtrar por cliente')}" aria-label="${t(lang, 'Filter by customer', 'Filtrar por cliente')}">
    </div>
    <select class="select input-sm w-auto" aria-label="${t(lang, 'Status', 'Status')}">
      <option>${t(lang, 'All statuses', 'Todos os status')}</option><option>${t(lang, 'Paid', 'Pago')}</option><option>${t(lang, 'Open', 'Aberto')}</option><option>${t(lang, 'Overdue', 'Atrasado')}</option>
    </select>
  </div>
  <div class="table-wrap">
    <table class="table table-hover">
      <caption class="sr-only">${t(lang, 'March invoices, sorted by customer or amount', 'Cobranças de março, ordenáveis por cliente ou valor')}</caption>
      <thead>
        <tr>
          <th scope="col" data-sortable><button type="button" data-sort>${t(lang, 'Customer', 'Cliente')}</button></th>
          <th scope="col">${t(lang, 'Status', 'Status')}</th>
          <th scope="col">${t(lang, 'Due date', 'Vencimento')}</th>
          <th scope="col" class="num" data-sortable data-sort-type="number"><button type="button" data-sort>${t(lang, 'Amount', 'Valor')}</button></th>
          <th scope="col" class="actions"><span class="sr-only">${t(lang, 'Actions', 'Ações')}</span></th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><div class="person"><span class="avatar avatar-sm avatar-neutral" aria-hidden="true">O2</span><span class="min-w-0"><span class="person-name block">Oficina 22</span><span class="person-meta block">${t(lang, 'Full service', 'Revisão completa')}</span></span></div></td>
          <td><span class="badge badge-danger badge-dot">${t(lang, 'Overdue', 'Atrasado')}</span></td>
          <td class="muted">${t(lang, 'Mar 2, 2026', '02/03/2026')}</td>
          <td class="num">${t(lang, '$2,450.00', 'R$ 2.450,00')}</td>
          <td class="actions"><button class="btn btn-ghost btn-icon btn-sm" type="button" aria-label="${t(lang, 'Actions for Oficina 22', 'Ações de Oficina 22')}">${icons.dots}</button></td>
        </tr>
        <tr aria-selected="true">
          <td><div class="person"><span class="avatar avatar-sm" aria-hidden="true">SL</span><span class="min-w-0"><span class="person-name block">Studio Lume</span><span class="person-meta block">${t(lang, 'March retainer', 'Mensalidade de março')}</span></span></div></td>
          <td><span class="badge badge-success badge-dot">${t(lang, 'Paid', 'Pago')}</span></td>
          <td class="muted">${t(lang, 'Mar 10, 2026', '10/03/2026')}</td>
          <td class="num">${t(lang, '$1,200.00', 'R$ 1.200,00')}</td>
          <td class="actions"><button class="btn btn-ghost btn-icon btn-sm" type="button" aria-label="${t(lang, 'Actions for Studio Lume', 'Ações de Studio Lume')}">${icons.dots}</button></td>
        </tr>
        <tr>
          <td><div class="person"><span class="avatar avatar-sm avatar-accent" aria-hidden="true">CV</span><span class="min-w-0"><span class="person-name block">Casa Verde</span><span class="person-meta block">${t(lang, 'Order 1042', 'Pedido 1042')}</span></span></div></td>
          <td><span class="badge badge-warning badge-dot">${t(lang, 'Due today', 'Vence hoje')}</span></td>
          <td class="muted">${t(lang, 'Mar 12, 2026', '12/03/2026')}</td>
          <td class="num">${t(lang, '$680.00', 'R$ 680,00')}</td>
          <td class="actions"><button class="btn btn-ghost btn-icon btn-sm" type="button" aria-label="${t(lang, 'Actions for Casa Verde', 'Ações de Casa Verde')}">${icons.dots}</button></td>
        </tr>
        <tr>
          <td><div class="person"><span class="avatar avatar-sm avatar-neutral" aria-hidden="true">NC</span><span class="min-w-0"><span class="person-name block">Nexo Contábil</span><span class="person-meta block">${t(lang, 'Fees', 'Honorários')}</span></span></div></td>
          <td><span class="badge badge-dot">${t(lang, 'Open', 'Aberto')}</span></td>
          <td class="muted">${t(lang, 'Mar 15, 2026', '15/03/2026')}</td>
          <td class="num">${t(lang, '$890.00', 'R$ 890,00')}</td>
          <td class="actions"><button class="btn btn-ghost btn-icon btn-sm" type="button" aria-label="${t(lang, 'Actions for Nexo Contábil', 'Ações de Nexo Contábil')}">${icons.dots}</button></td>
        </tr>
      </tbody>
    </table>
  </div>
</section>`,
  },
  {
    id: 'data-table',
    name: l('Data table', 'Tabela de dados'),
    text: l('Rows to select, actions on the selection and sortable headers, with `@tupik/ui/js/data`.', 'Linhas para selecionar, ações sobre a seleção e cabeçalhos ordenáveis, com o `@tupik/ui/js/data`.'),
    covers: ['data-table'],
    section: 'data-table',
    size: 'full',
    layout: 'block',
    html: (lang) => `
<div class="card">
  <div class="table-bulk-bar" data-tk-for="cat-data-table">
    <span class="grow"><strong data-selected-count>1</strong> ${t(lang, 'selected', 'selecionado')}</span>
    <button class="btn btn-sm" type="button">${t(lang, 'Send reminder', 'Enviar lembrete')}</button>
  </div>
  <div class="table-wrap">
    <table class="table table-hover" id="cat-data-table" data-tk-table data-density="compact">
      <caption class="sr-only">${t(lang, 'Customers with open invoices', 'Clientes com cobrança em aberto')}</caption>
      <thead>
        <tr>
          <th scope="col"><input class="checkbox" type="checkbox" data-tk-select aria-label="${t(lang, 'Select all', 'Selecionar todos')}"></th>
          <th scope="col"><button class="th-sort" type="button" data-sort="customer">${t(lang, 'Customer', 'Cliente')}</button></th>
          <th scope="col" class="num" aria-sort="descending"><button class="th-sort" type="button" data-sort="balance">${t(lang, 'Open balance', 'Em aberto')}</button></th>
        </tr>
      </thead>
      <tbody>
        <tr data-key="aurora" aria-selected="true"><td><input class="checkbox" type="checkbox" data-tk-select checked aria-label="${t(lang, 'Select', 'Selecionar')} Padaria Aurora"></td><td>Padaria Aurora</td><td class="num" data-value="3480">${t(lang, '$3,480.00', 'R$ 3.480,00')}</td></tr>
        <tr data-key="nexo" aria-selected="false"><td><input class="checkbox" type="checkbox" data-tk-select aria-label="${t(lang, 'Select', 'Selecionar')} Nexo Contábil"></td><td>Nexo Contábil</td><td class="num" data-value="890">${t(lang, '$890.00', 'R$ 890,00')}</td></tr>
        <tr data-key="cafe" aria-selected="false"><td><input class="checkbox" type="checkbox" data-tk-select aria-label="${t(lang, 'Select', 'Selecionar')} Ponto Café"></td><td>Ponto Café</td><td class="num" data-value="412.5">${t(lang, '$412.50', 'R$ 412,50')}</td></tr>
      </tbody>
    </table>
  </div>
</div>`,
  },
  {
    id: 'list',
    name: l('List', 'Lista'),
    text: l('Rows of activity with an icon, a short text and a detail line.', 'Linhas de atividade com um ícone, um texto curto e uma linha de detalhe.'),
    covers: ['list'],
    section: 'lists',
    layout: 'block',
    html: (lang) => `
<section class="card" aria-labelledby="cat-list-title">
  <div class="card-header">
    <h3 class="card-title" id="cat-list-title">${t(lang, 'Activity', 'Atividade')}</h3>
    <button class="btn btn-link btn-sm" type="button">${t(lang, 'View all', 'Ver tudo')}</button>
  </div>
  <ul class="list list-padded">
    <li class="list-item">
      <span class="icon-box icon-box-neutral" style="--size: 2rem">${icons.check}</span>
      <div class="list-item-main"><p class="text-sm font-medium truncate">${t(lang, 'Studio Lume paid $1,200.00', 'Studio Lume pagou R$ 1.200,00')}</p><p class="text-xs text-subtle">${t(lang, 'Bank transfer · 12 min ago', 'Transferência · há 12 min')}</p></div>
    </li>
    <li class="list-item">
      <span class="icon-box icon-box-neutral" style="--size: 2rem">${icons.mail}</span>
      <div class="list-item-main"><p class="text-sm font-medium truncate">${t(lang, 'Reminder sent to Casa Verde', 'Lembrete enviado para Casa Verde')}</p><p class="text-xs text-subtle">${t(lang, 'Email · 1 h ago', 'E-mail · há 1 h')}</p></div>
    </li>
    <li class="list-item">
      <span class="icon-box icon-box-neutral" style="--size: 2rem">${icons.card}</span>
      <div class="list-item-main"><p class="text-sm font-medium truncate">${t(lang, 'New invoice for Oficina 22', 'Nova cobrança para Oficina 22')}</p><p class="text-xs text-subtle">${t(lang, 'Bank slip · 3 h ago', 'Boleto · há 3 h')}</p></div>
    </li>
  </ul>
</section>`,
  },
  {
    id: 'dl',
    name: l('Label and value pairs', 'Pares rótulo e valor'),
    text: l('Simple facts about one record, in a definition list inside a card.', 'Fatos simples sobre um registro, numa lista de definição dentro de um cartão.'),
    covers: ['dl'],
    section: 'dl',
    layout: 'block',
    html: (lang) => `
<div class="card">
  <dl class="dl card-body">
    <div><dt>${t(lang, 'Customer', 'Cliente')}</dt><dd>Studio Lume ${t(lang, 'Ltd.', 'Ltda.')}</dd></div>
    <div><dt>${t(lang, 'Tax ID', 'CNPJ')}</dt><dd>12.345.678/0001-90</dd></div>
    <div><dt>${t(lang, 'Plan', 'Plano')}</dt><dd>${t(lang, 'Business, $129.00 per month', 'Negócio, R$ 129,00 por mês')}</dd></div>
    <div><dt>${t(lang, 'Next invoice', 'Próxima cobrança')}</dt><dd>${t(lang, 'Apr 10, 2026', '10/04/2026')}</dd></div>
  </dl>
</div>`,
  },
  {
    id: 'timeline',
    name: l('Timeline', 'Linha do tempo'),
    text: l('Events in order, each with its time in a machine-readable datetime.', 'Eventos em ordem, cada um com a hora num datetime legível pela máquina.'),
    covers: ['timeline'],
    section: 'timeline',
    layout: 'block',
    html: (lang) => `
<ol class="timeline">
  <li><time datetime="2026-03-10T14:40">${t(lang, 'Mar 10, 2:40 PM', '10/03, 14:40')}</time><p>${t(lang, 'Payment received and the invoice closed automatically.', 'Pagamento recebido e cobrança baixada automaticamente.')}</p></li>
  <li><time datetime="2026-03-10T09:12">${t(lang, 'Mar 10, 9:12 AM', '10/03, 09:12')}</time><p>${t(lang, 'Invoice for $1,200.00 issued to Studio Lume.', 'Cobrança de R$ 1.200,00 emitida para Studio Lume.')}</p></li>
  <li><time datetime="2026-03-07T08:00">${t(lang, 'Mar 7, 8:00 AM', '07/03, 08:00')}</time><p>${t(lang, 'Reminder sent by email.', 'Lembrete enviado por e-mail.')}</p></li>
</ol>`,
  },
  {
    id: 'bars',
    name: l('Bar chart', 'Gráfico de barras'),
    text: l('Bars drawn in CSS, with a caption under each one and a text summary above.', 'Barras desenhadas em CSS, com uma legenda embaixo de cada uma e um resumo em texto acima.'),
    covers: ['bars'],
    section: 'bars',
    layout: 'block',
    html: (lang) => `
<div class="card">
  <div class="card-body stack">
    <div>
      <p class="text-sm text-muted">${t(lang, 'Payments received per month', 'Entradas por mês')}</p>
      <p class="card-title">${t(lang, '$48,230 in March, the best month of the half-year', 'R$ 48.230 em março, o melhor mês do semestre')}</p>
    </div>
    <div class="bars" role="img" aria-label="${t(lang, 'Payments per month: October $21k, November $27k, December $24k, January $31k, February $35k, March $48k, April in progress', 'Entradas por mês: outubro R$ 21 mil, novembro R$ 27 mil, dezembro R$ 24 mil, janeiro R$ 31 mil, fevereiro R$ 35 mil, março R$ 48 mil, abril em andamento')}">
      <span style="--v:0.42" data-label="${t(lang, 'Oct', 'Out')}"></span>
      <span style="--v:0.55" data-label="${t(lang, 'Nov', 'Nov')}"></span>
      <span style="--v:0.48" data-label="${t(lang, 'Dec', 'Dez')}"></span>
      <span style="--v:0.63" data-label="${t(lang, 'Jan', 'Jan')}"></span>
      <span style="--v:0.71" data-label="${t(lang, 'Feb', 'Fev')}"></span>
      <span style="--v:0.86" data-label="${t(lang, 'Mar', 'Mar')}"></span>
      <span style="--v:0.4" data-label="${t(lang, 'Apr', 'Abr')}" data-muted></span>
    </div>
  </div>
</div>`,
  },
  {
    id: 'empty',
    name: l('Empty state', 'Estado vazio'),
    text: l('What to show when a list has no items yet, with the next step as a button.', 'O que mostrar quando uma lista ainda não tem itens, com o próximo passo num botão.'),
    covers: ['empty'],
    section: 'empty',
    layout: 'block',
    html: (lang) => `
<div class="empty empty-dashed">
  <span class="empty-icon">${icons.inbox}</span>
  <h3 class="empty-title">${t(lang, 'No invoices yet', 'Nenhuma cobrança ainda')}</h3>
  <p class="empty-text">${t(lang, 'Create the first invoice and the customer gets the payment link by email.', 'Crie a primeira cobrança e o cliente recebe o link de pagamento por e-mail.')}</p>
  <button class="btn btn-primary" type="button">${icons.plus}${t(lang, 'New invoice', 'Nova cobrança')}</button>
</div>`,
  },
  {
    id: 'progress',
    name: l('Progress bar', 'Barra de progresso'),
    text: l('A bar with a known value in four tones, and one without a value while the wait lasts.', 'Uma barra com valor conhecido em quatro tons, e uma sem valor enquanto a espera dura.'),
    covers: ['progress'],
    section: 'progress',
    layout: 'block',
    states: ['progress-indeterminate'],
    html: (lang) => `
<div class="stack max-w-md">
  <div class="stack stack-xs">
    <p class="text-sm">${t(lang, 'Plan limit: 76 of 100 invoices', 'Limite do plano: 76 de 100 cobranças')}</p>
    <div class="progress" role="progressbar" aria-label="${t(lang, 'Invoices used this month', 'Cobranças usadas no mês')}" aria-valuenow="76" aria-valuemin="0" aria-valuemax="100" style="--value: 76%"></div>
  </div>
  <div class="progress progress-success" role="progressbar" aria-label="${t(lang, 'Reconciliation', 'Conciliação')}" aria-valuenow="96" aria-valuemin="0" aria-valuemax="100" style="--value: 96%"></div>
  <div class="progress progress-warning" role="progressbar" aria-label="${t(lang, 'User limit', 'Limite de usuários')}" aria-valuenow="80" aria-valuemin="0" aria-valuemax="100" style="--value: 80%"></div>
  <div class="progress progress-indeterminate" role="progressbar" aria-label="${t(lang, 'Importing the bank statement', 'Importando o extrato do banco')}"></div>
</div>`,
  },
  {
    id: 'progress-ring',
    name: l('Progress ring', 'Anel de progresso'),
    text: l('A circular progress with the number inside, in default, success and large sizes.', 'Um progresso circular com o número dentro, nos tamanhos padrão, sucesso e grande.'),
    covers: ['progress-ring'],
    html: (lang) => `
<div class="cluster">
  <div class="progress-ring" role="progressbar" aria-label="${t(lang, 'Invoices paid', 'Cobranças pagas')}" aria-valuenow="62" aria-valuemin="0" aria-valuemax="100" style="--value: 62%">62%</div>
  <div class="progress-ring progress-success" role="progressbar" aria-label="${t(lang, 'Reconciled', 'Conciliado')}" aria-valuenow="90" aria-valuemin="0" aria-valuemax="100" style="--value: 90%">90%</div>
  <div class="progress-ring progress-ring-lg" role="progressbar" aria-label="${t(lang, 'Goal for the month', 'Meta do mês')}" aria-valuenow="48" aria-valuemin="0" aria-valuemax="100" style="--value: 48%">48%</div>
</div>`,
  },
  {
    id: 'skeleton',
    name: l('Skeleton loading', 'Carregamento com esqueleto'),
    text: l('Grey blocks in the shape of the content on its way, inside a container marked busy.', 'Blocos cinza com a forma do conteúdo que vai chegar, dentro de um contêiner marcado como ocupado.'),
    covers: ['skeleton'],
    section: 'progress',
    layout: 'block',
    html: (lang) => `
<div class="card" aria-busy="true">
  <div class="card-body stack stack-sm">
    <p class="text-sm text-muted">${t(lang, 'Loading invoices', 'Carregando cobranças')}</p>
    <div class="person" aria-hidden="true"><span class="skeleton skeleton-circle w-10 h-10"></span><span class="stack stack-xs w-full"><span class="skeleton skeleton-text w-1/3"></span><span class="skeleton skeleton-text w-1/2"></span></span></div>
    <span class="skeleton h-4 w-full" aria-hidden="true"></span>
    <span class="skeleton h-4 w-3/4" aria-hidden="true"></span>
  </div>
</div>`,
  },
  {
    id: 'spinner',
    name: l('Spinner', 'Rodinha de carregamento'),
    text: l('A short wait with no predictable content, named for assistive technology.', 'Uma espera curta, sem conteúdo previsível, com nome para a tecnologia assistiva.'),
    covers: ['spinner'],
    section: 'progress',
    html: (lang) => `
<div class="cluster">
  <span class="spinner" role="status" aria-label="${t(lang, 'Loading', 'Carregando')}"></span>
  <span class="spinner spinner-lg" aria-hidden="true"></span>
  <span class="text-sm">${t(lang, 'Syncing the bank statement...', 'Sincronizando o extrato do banco...')}</span>
</div>`,
  },
  {
    id: 'carousel',
    name: l('Carousel', 'Carrossel'),
    text: l('Native scrolling with snap, buttons and a count. It never moves by itself.', 'Rolagem nativa com encaixe, botões e contagem. Nunca se move sozinho.'),
    covers: ['carousel'],
    section: 'overview',
    size: 'wide',
    layout: 'block',
    html: (lang) => carousel(lang),
  },
];

export default entries;
