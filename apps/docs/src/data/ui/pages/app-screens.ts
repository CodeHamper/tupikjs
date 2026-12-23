import { l, type Localized } from '../../i18n';
import { icons, tr, type Lang } from '../snippets';
import type { UiDocPage } from '../types';

/** Link da barra lateral: texto, ícone e badge opcional. */
interface NavLink {
  name: Localized;
  icon: string;
  current?: boolean;
  badge?: string;
}

const mainLinks: readonly NavLink[] = [
  { name: l('Home', 'Início'), icon: icons.home, current: true },
  { name: l('Invoices', 'Cobranças'), icon: icons.card, badge: '38' },
  { name: l('Cash', 'Caixa'), icon: icons.wallet },
  { name: l('Customers', 'Clientes'), icon: icons.users },
  { name: l('Reports', 'Relatórios'), icon: icons.chart },
];

const accountLinks: readonly NavLink[] = [
  { name: l('Settings', 'Configurações'), icon: icons.sliders },
  { name: l('Help', 'Ajuda'), icon: icons.info },
];

const navLink = (link: NavLink, lang: Lang): string =>
  `<a class="sidebar-link" href="#"${link.current ? ' aria-current="page"' : ''}>${link.icon}${tr(link.name, lang)}${link.badge ? `<span class="badge">${link.badge}</span>` : ''}</a>`;

const brandMark = `<svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect width="32" height="32" rx="9" fill="var(--tk-primary)"/><path d="M10 11h12M16 11v11" stroke="var(--tk-on-primary)" stroke-width="3.2" stroke-linecap="round"/></svg>`;

/** Barra lateral completa: marca e os dois grupos de links. */
const sidebar = (lang: Lang): string => `
    <a class="sidebar-brand" href="#">${brandMark}Fluxo</a>
    <nav class="sidebar-section" aria-label="${lang === 'en' ? 'Main' : 'Principal'}">
      ${mainLinks.map((link) => navLink(link, lang)).join('\n      ')}
    </nav>
    <nav class="sidebar-section" aria-label="${lang === 'en' ? 'Account' : 'Conta'}">
      <p class="sidebar-label">${lang === 'en' ? 'Account' : 'Conta'}</p>
      ${accountLinks.map((link) => navLink(link, lang)).join('\n      ')}
    </nav>`;

/** Casca do app: só código, porque ocupa a altura toda da janela. */
const shellCode = `<div class="app-shell">
  <aside class="sidebar" aria-label="App navigation">
    <a class="sidebar-brand" href="/">Fluxo</a>
    <nav class="sidebar-section" aria-label="Main">
      <a class="sidebar-link" href="/" aria-current="page">Home</a>
      <a class="sidebar-link" href="/invoices">Invoices <span class="badge">38</span></a>
    </nav>
    <div class="sidebar-footer">
      <!-- plan and user account -->
    </div>
  </aside>

  <div class="app-main">
    <header class="topbar">
      <button class="btn btn-ghost btn-icon topbar-mobile-only" aria-label="Open menu">…</button>
      <label class="search">…</label>
      <div class="cluster ml-auto"><!-- theme, notifications, account --></div>
    </header>

    <main class="app-content" id="content">
      <div class="page-header">…</div>
      <!-- page content -->
    </main>
  </div>
</div>`;

/** Painel inicial: cabeçalho, aviso, indicadores, gráfico, atividade e tabela. Ids do pt com sufixo. */
const dashboard = (lang: Lang): string => {
  const s = lang === 'pt' ? '-pt' : '';
  const en = lang === 'en';
  return `
<div class="page-header">
  <div>
    <h1 class="page-title">${en ? 'Good morning, Carla' : 'Bom dia, Carla'}</h1>
    <p class="page-description">${en ? 'March so far. Updated 4 minutes ago.' : 'Março até agora. Atualizado há 4 minutos.'}</p>
  </div>
  <div class="page-actions">
    <a class="btn" href="#">${icons.download}${en ? 'Export' : 'Exportar'}</a>
    <button class="btn btn-primary" type="button">${icons.plus}${en ? 'New invoice' : 'Nova cobrança'}</button>
  </div>
</div>

<div class="alert alert-warning mb-6">
  ${icons.alert}
  <div>
    <p class="alert-title">${en ? '3 invoices are due today' : '3 cobranças vencem hoje'}</p>
    <p class="alert-body">${en ? 'Customers already got the reminder. Send a second notice now if you want.' : 'Os clientes já receberam o lembrete. Se quiser, mande um segundo aviso agora.'}</p>
  </div>
</div>

<section class="stat-group mb-6" data-stagger="fade-up" aria-label="${en ? 'Indicators for the month' : 'Indicadores do mês'}">
  <div class="stat"><span class="stat-label">${en ? 'Received' : 'Recebido'}</span><span class="stat-value">${en ? '$48,230' : 'R$ 48.230'}</span><span class="stat-footer"><span class="stat-delta" data-trend="up">${en ? '12.4%' : '12,4%'}</span> ${en ? 'vs. February' : 'vs. fevereiro'}</span></div>
  <div class="stat"><span class="stat-label">${en ? 'To receive' : 'A receber'}</span><span class="stat-value">${en ? '$12,910' : 'R$ 12.910'}</span><span class="stat-footer"><span class="stat-delta">${en ? '38 open' : '38 abertas'}</span></span></div>
  <div class="stat"><span class="stat-label">${en ? 'Late payments' : 'Inadimplência'}</span><span class="stat-value">2.1%</span><span class="stat-footer"><span class="stat-delta" data-trend="down">${en ? '0.8 pp' : '0,8 pp'}</span> ${en ? 'this month' : 'no mês'}</span></div>
</section>

<div class="grid gap-6 lg:grid-cols-3 mb-6">
  <section class="card lg:col-span-2" aria-labelledby="dash-entradas${s}">
    <div class="card-header">
      <div>
        <h2 class="card-title" id="dash-entradas${s}">${en ? 'Payments per week' : 'Entradas por semana'}</h2>
        <p class="card-description">${en ? 'Amounts received, after fees' : 'Valores recebidos, já descontadas as tarifas'}</p>
      </div>
    </div>
    <div class="card-body">
      <div class="bars" role="img" aria-label="${en ? 'Weekly payments growing, with week 6 in progress' : 'Entradas semanais em crescimento, com a semana 6 em andamento'}" style="--h: 10rem; --gap: .75rem">
        <span style="--v:.38" data-label="W1"></span><span style="--v:.52" data-label="W2"></span><span style="--v:.64" data-label="W3"></span>
        <span style="--v:.72" data-label="W4"></span><span style="--v:.92" data-label="W5"></span><span style="--v:.35" data-label="W6" data-muted></span>
      </div>
    </div>
  </section>
  <section class="card" aria-labelledby="dash-atividade${s}">
    <div class="card-header"><h2 class="card-title" id="dash-atividade${s}">${en ? 'Activity' : 'Atividade'}</h2><a class="btn btn-link btn-sm" href="#">${en ? 'View all' : 'Ver tudo'}</a></div>
    <ul class="list list-padded">
      <li class="list-item"><div class="list-item-main"><p class="text-sm font-medium truncate">${en ? 'Studio Lume paid $1,200.00' : 'Studio Lume pagou R$ 1.200,00'}</p><p class="text-xs text-subtle">${en ? 'Pix · 12 min ago' : 'Pix · há 12 min'}</p></div></li>
      <li class="list-item"><div class="list-item-main"><p class="text-sm font-medium truncate">${en ? 'Reminder sent to Casa Verde' : 'Lembrete enviado para Casa Verde'}</p><p class="text-xs text-subtle">${en ? 'WhatsApp · 1 h ago' : 'WhatsApp · há 1 h'}</p></div></li>
    </ul>
  </section>
</div>

<section class="card" aria-labelledby="dash-recentes${s}">
  <div class="card-header"><h2 class="card-title" id="dash-recentes${s}">${en ? 'Recent invoices' : 'Cobranças recentes'}</h2></div>
  <div class="table-wrap">
    <table class="table table-hover">
      <thead><tr><th scope="col">${en ? 'Customer' : 'Cliente'}</th><th scope="col">Status</th><th scope="col" class="num">${en ? 'Amount' : 'Valor'}</th></tr></thead>
      <tbody>
        <tr><td>Studio Lume</td><td><span class="badge badge-success badge-dot">${en ? 'Paid' : 'Pago'}</span></td><td class="num">${en ? '$1,200.00' : 'R$ 1.200,00'}</td></tr>
        <tr><td>Casa Verde</td><td><span class="badge badge-warning badge-dot">${en ? 'Due today' : 'Vence hoje'}</span></td><td class="num">${en ? '$680.00' : 'R$ 680,00'}</td></tr>
      </tbody>
    </table>
  </div>
</section>`;
};

/** Tela de configurações com abas; os ids do pt têm sufixo para não repetir dentro do iframe. */
const settings = (lang: Lang): string => {
  const s = lang === 'pt' ? '-pt' : '';
  const en = lang === 'en';
  return `
<div class="page-header">
  <div>
    <h1 class="page-title">${en ? 'Settings' : 'Configurações'}</h1>
    <p class="page-description">${en ? 'Company details, team and billing.' : 'Dados da empresa, equipe e cobrança.'}</p>
  </div>
</div>

<div data-tabs>
  <div class="tabs" role="tablist" aria-label="${en ? 'Settings sections' : 'Seções de configurações'}">
    <button class="tab" role="tab" id="cfg-tab-profile${s}" aria-selected="true" aria-controls="cfg-panel-profile${s}">${en ? 'Profile' : 'Perfil'}</button>
    <button class="tab" role="tab" id="cfg-tab-team${s}" aria-selected="false" aria-controls="cfg-panel-team${s}">${en ? 'Team' : 'Equipe'} <span class="badge">5</span></button>
    <button class="tab" role="tab" id="cfg-tab-billing${s}" aria-selected="false" aria-controls="cfg-panel-billing${s}">${en ? 'Billing' : 'Cobrança'}</button>
  </div>

  <div id="cfg-panel-profile${s}" role="tabpanel" aria-labelledby="cfg-tab-profile${s}">
    <form action="#" method="post" onsubmit="return false">
      <section class="form-section" aria-labelledby="cfg-sec-public${s}">
        <div>
          <h2 class="form-section-title" id="cfg-sec-public${s}">${en ? 'Public profile' : 'Perfil público'}</h2>
          <p class="form-section-description">${en ? 'This information appears on invoices and on your payment page.' : 'Essas informações aparecem nas cobranças e na sua página de pagamento.'}</p>
        </div>
        <div class="stack stack-lg max-w-xl">
          <div class="field">
            <label class="label" for="cfg-name${s}">${en ? 'Company name' : 'Nome da empresa'}</label>
            <input class="input" id="cfg-name${s}" name="name" type="text" autocomplete="organization" value="Studio Lume">
          </div>
          <div class="field">
            <label class="label" for="cfg-email${s}">${en ? 'Contact email' : 'E-mail de contato'}</label>
            <input class="input" id="cfg-email${s}" name="email" type="email" autocomplete="email" value="${en ? 'hello@studiolume.com' : 'oi@studiolume.com.br'}">
          </div>
        </div>
      </section>
      <div class="cluster justify-end mt-6">
        <button class="btn" type="reset">${en ? 'Cancel' : 'Cancelar'}</button>
        <button class="btn btn-primary" type="submit">${en ? 'Save changes' : 'Salvar alterações'}</button>
      </div>
    </form>
  </div>
  <div id="cfg-panel-team${s}" role="tabpanel" aria-labelledby="cfg-tab-team${s}" hidden>
    <p class="text-muted">${en ? 'Invite people and set each person\'s role.' : 'Convide pessoas e defina o papel de cada uma.'}</p>
  </div>
  <div id="cfg-panel-billing${s}" role="tabpanel" aria-labelledby="cfg-tab-billing${s}" hidden>
    <p class="text-muted">${en ? 'Current plan, payment method and invoices.' : 'Plano atual, forma de pagamento e faturas.'}</p>
  </div>
</div>`;
};

/** Topo do app: menu do celular, busca com atalho e ações. */
const topbar = (lang: Lang): string => {
  const en = lang === 'en';
  return `
<header class="topbar">
  <button class="btn btn-ghost btn-icon topbar-mobile-only" type="button" aria-label="${en ? 'Open menu' : 'Abrir menu'}">${icons.menu}</button>
  <label class="search">
    ${icons.search}
    <input type="search" placeholder="${en ? 'Search customers or invoices' : 'Buscar cliente ou cobrança'}" aria-label="${en ? 'Search' : 'Buscar'}">
    <kbd>/</kbd>
  </label>
  <div class="cluster ml-auto" style="--gap: .25rem">
    <button class="btn btn-ghost btn-icon" type="button" aria-label="${en ? 'Notifications, 3 new' : 'Notificações, 3 novas'}">${icons.bell}</button>
    <span class="avatar avatar-sm" role="img" aria-label="Carla Souza">CS</span>
  </div>
</header>`;
};

const page: UiDocPage = {
  slug: 'app-screens',
  group: 'patterns',
  order: 2,
  title: l('App screens', 'Telas de aplicativo'),
  description: l(
    'App shell with sidebar and top bar, page header, and the dashboard and settings recipes.',
    'Casca com barra lateral e topo, cabeçalho de página e as receitas de dashboard e configurações.',
  ),
  sections: [
    {
      id: 'shell',
      title: l('The app shell', 'A casca do app'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            Every app starts with \`.app-shell\`: a grid with the sidebar (\`aside.sidebar\`) and the main area (\`.app-main\`). On screens up to 64rem the sidebar hides and the \`.topbar\` shows a menu button (\`topbar-mobile-only\`); from there on the sidebar stays fixed. The sidebar width comes from \`--sidebar-w\` (16rem by default).

            Inside \`.app-main\` sit the \`header.topbar\` (fixed to the top, with search and actions) and the \`main.app-content\`, which centers the content and caps its width with \`--content-w\` (90rem by default).

            The \`.app-shell\` fills the full window height (\`100dvh\`), so it is shown here as code only. The sidebar and top bar below show each piece on its own.
            `,
            `
            Todo app começa com \`.app-shell\`: uma grade com a barra lateral (\`aside.sidebar\`) e a área principal (\`.app-main\`). Em telas até 64rem a barra lateral some e o \`.topbar\` mostra um botão de menu (\`topbar-mobile-only\`); a partir daí a barra lateral fica fixa. A largura da lateral vem de \`--sidebar-w\` (16rem por padrão).

            Dentro de \`.app-main\` ficam o \`header.topbar\` (fixo no topo, com busca e ações) e o \`main.app-content\`, que centraliza o conteúdo e limita a largura por \`--content-w\` (90rem por padrão).

            O \`.app-shell\` ocupa a altura toda da janela (\`100dvh\`), então ele é mostrado aqui só como código. A barra lateral e o topo abaixo mostram cada peça isolada.
            `,
          ),
        },
        {
          kind: 'code',
          lang: 'html',
          code: shellCode,
        },
      ],
    },
    {
      id: 'sidebar',
      title: l('Sidebar', 'Barra lateral'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Inside `.sidebar`: a `.sidebar-brand` (the brand), one or more `.sidebar-section` (each one a `<nav>` with an `aria-label`), a `.sidebar-label` (group title) and `.sidebar-link` items. The link for the current page takes `aria-current="page"`. An icon comes before the text and a `.badge` after it (it moves to the right on its own). `.sidebar-footer` pushes the final block (plan, user) to the bottom. `sidebar-dark` switches to a dark bar.',
            'Dentro de `.sidebar`: `.sidebar-brand` (marca), um ou mais `.sidebar-section` (cada um um `<nav>` com `aria-label`), `.sidebar-label` (título do grupo) e `.sidebar-link`. O link da página atual leva `aria-current="page"`. Ícone antes do texto e `.badge` depois (vai para a direita sozinho). `.sidebar-footer` empurra o bloco final (plano, usuário) para o rodapé. `sidebar-dark` inverte para uma barra escura.',
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 470,
          html: l(
            `
<div class="cluster items-start p-4">
  <div class="sidebar border rounded-xl p-3 max-w-xs w-full stack">
    ${sidebar('en')}
  </div>
  <div class="sidebar sidebar-dark rounded-xl p-3 max-w-xs w-full stack">
    ${sidebar('en')}
  </div>
</div>`,
            `
<div class="cluster items-start p-4">
  <div class="sidebar border rounded-xl p-3 max-w-xs w-full stack">
    ${sidebar('pt')}
  </div>
  <div class="sidebar sidebar-dark rounded-xl p-3 max-w-xs w-full stack">
    ${sidebar('pt')}
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'topbar',
      title: l('Top bar and search', 'Barra superior e busca'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'The `header.topbar` is fixed to the top. The menu button takes `topbar-mobile-only` (it only shows where the sidebar hides). `.search` is a field with an icon and a `<kbd>` shortcut; the `label` wraps everything, so the field has an accessible name. The actions go in a `.cluster ml-auto`, which pushes them to the right.',
            'O `header.topbar` é fixo no topo. O botão de menu leva `topbar-mobile-only` (só aparece onde a lateral some). `.search` é um campo com ícone e atalho `<kbd>`; o `label` envolve tudo, então o campo tem nome acessível. As ações vão num `.cluster ml-auto`, que as empurra para a direita.',
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 120,
          html: l(topbar('en'), topbar('pt')),
        },
      ],
    },
    {
      id: 'page-header',
      title: l('Page header', 'Cabeçalho de página'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'The `.page-header` opens every app screen: a `.page-title` (the `h1`, the only one on the page) with the `.page-description` on the left and `.page-actions` on the right. **The main action of the screen goes in `.page-actions`**, always as the only `btn-primary`; secondary actions sit beside it. On narrow screens the blocks wrap onto separate lines.',
            'O `.page-header` abre cada tela do app: `.page-title` (o `h1`, único na página) com `.page-description` à esquerda e `.page-actions` à direita. **A ação principal da tela vai em `.page-actions`**, sempre como o único `btn-primary`; ações secundárias ficam ao lado dela. Em telas estreitas, os blocos vão para linhas separadas.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="page-header">
  <div>
    <h1 class="page-title">Invoices</h1>
    <p class="page-description">38 open, $12,910.00 to receive.</p>
  </div>
  <div class="page-actions">
    <a class="btn" href="#">${icons.download}Export</a>
    <button class="btn btn-primary" type="button">${icons.plus}New invoice</button>
  </div>
</div>`,
            `
<div class="page-header">
  <div>
    <h1 class="page-title">Cobranças</h1>
    <p class="page-description">38 abertas, R$ 12.910,00 a receber.</p>
  </div>
  <div class="page-actions">
    <a class="btn" href="#">${icons.download}Exportar</a>
    <button class="btn btn-primary" type="button">${icons.plus}Nova cobrança</button>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'dashboard',
      title: l('Dashboard recipe', 'Receita: dashboard'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'The order from top to bottom: page header, a notice (only when something needs action), a strip of indicators, a chart next to the recent activity, and the table of the latest records. Two columns come from `grid lg:grid-cols-3`, with the chart in `lg:col-span-2`. Combine it with the sidebar and top bar above for the full app.',
            'A ordem, de cima para baixo: cabeçalho de página, aviso (só quando algo exige ação), faixa de indicadores, gráfico ao lado da atividade recente e a tabela dos registros mais recentes. Duas colunas vêm de `grid lg:grid-cols-3`, com o gráfico em `lg:col-span-2`. Combine com a barra lateral e o topo acima para ter o app completo.',
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 980,
          html: l(dashboard('en'), dashboard('pt')),
        },
      ],
    },
    {
      id: 'settings',
      title: l('Settings recipe', 'Receita: configurações'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'Page header, `.tabs` with one panel per section and, inside each panel, a `.form-section`: title and explanation on the left, fields on the right (`max-w-xl`). The save bar sits at the end of the form, aligned to the right, with `btn-primary` on "Save changes". The tabs need `ui.js` (`data-tabs`).',
            'Cabeçalho de página, `.tabs` com um painel por seção e, dentro de cada painel, `.form-section`: título e explicação à esquerda, campos à direita (`max-w-xl`). A barra de salvar fica no fim do formulário, alinhada à direita, com `btn-primary` em "Salvar alterações". As abas precisam do `ui.js` (`data-tabs`).',
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 560,
          html: l(settings('en'), settings('pt')),
        },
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
            - **Shallow navigation:** a sidebar with at most 7 main items, in up to 2 groups. If you need more than two menu levels, rethink the structure.
            - One \`h1\` per screen, and it is the \`.page-title\`. Inner sections use \`h2\` (\`card-title\`, \`form-section-title\`).
            - The main action of the screen goes in \`.page-actions\`, to the right of the title. Actions for one table row stay at the end of that row; actions for a card go in the \`card-header\` or \`card-footer\`.
            - One \`btn-primary\` per screen (or per card or modal). The rest are \`btn\` or \`btn-ghost\`.
            - Mark the current page in the sidebar with \`aria-current="page"\`, not only with color.
            - Density: tables and lists used every day use \`table-compact\` and \`btn-sm\`; reading and settings screens use the default spacing.
            - Keep content at a readable width. \`.app-content\` already caps it with \`--content-w\`; for form or text screens use \`max-w-xl\` or \`max-w-3xl\` inside it.
            - On narrow screens the sidebar hides: make sure the menu button (\`topbar-mobile-only\`) exists and has an \`aria-label\`.
            - Every listed data set has an empty and a loading state (see Tables and data). Every destructive action asks for confirmation in a modal.
            - Color in the interface is for state (success, overdue, alert), not for decoration.
            `,
            `
            - **Navegação rasa:** barra lateral com no máximo 7 itens principais, em até 2 grupos. Se precisar de mais de dois níveis de menu, repense a estrutura.
            - Um \`h1\` por tela, e é o \`.page-title\`. Seções internas usam \`h2\` (\`card-title\`, \`form-section-title\`).
            - A ação principal da tela fica em \`.page-actions\`, à direita do título. Ações de uma linha da tabela ficam no fim da própria linha; ações de um cartão ficam no \`card-header\` ou no \`card-footer\`.
            - Um só \`btn-primary\` por tela (ou por cartão ou modal). O resto é \`btn\` ou \`btn-ghost\`.
            - Marque a página atual na barra lateral com \`aria-current="page"\`, não só com cor.
            - Densidade: tabelas e listas de uso diário usam \`table-compact\` e \`btn-sm\`; telas de leitura e configuração usam o espaçamento padrão.
            - Mantenha o conteúdo numa largura legível. O \`.app-content\` já limita por \`--content-w\`; para telas de formulário ou texto use \`max-w-xl\` ou \`max-w-3xl\` dentro dele.
            - Em telas estreitas a lateral some: garanta que o botão de menu (\`topbar-mobile-only\`) exista e tenha \`aria-label\`.
            - Todo dado listado tem estado vazio e de carregamento (veja Tabelas e dados). Toda ação destrutiva pede confirmação num modal.
            - Cor na interface é para estado (sucesso, atraso, alerta), não para decorar.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
