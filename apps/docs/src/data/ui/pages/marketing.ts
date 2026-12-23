import { l, type Localized } from '../../i18n';
import { icon, tr, type Lang } from '../snippets';
import type { UiDocPage } from '../types';

/** Recurso de uma landing page: dados fora do markup, renderizados com .map. */
interface Feature {
  title: Localized;
  text: Localized;
  path: string;
}

const features: readonly Feature[] = [
  {
    title: l('Bank slip, Pix and card on one link', 'Boleto, Pix e cartão no mesmo link'),
    text: l('Your customer picks how to pay, and Fluxo closes the invoice on its own.', 'O cliente escolhe como pagar e o Fluxo baixa a cobrança sozinho.'),
    path: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>',
  },
  {
    title: l('Reminders before the due date', 'Lembrete antes do vencimento'),
    text: l('Email and WhatsApp three days before and on the day, in the tone you choose.', 'E-mail e WhatsApp três dias antes e no dia, no tom que você escolher.'),
    path: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  },
  {
    title: l('Projected cash', 'Caixa projetado'),
    text: l('The balance for the next 90 days, with what is already collected and what is due.', 'Saldo dos próximos 90 dias com o que já foi cobrado e o que vence.'),
    path: '<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>',
  },
];

const featureGrid = (lang: Lang): string =>
  features
    .map(
      (f) => `
  <div class="feature">
    <span class="icon-box">${icon(f.path)}</span>
    <h3 class="feature-title">${tr(f.title, lang)}</h3>
    <p class="feature-text">${tr(f.text, lang)}</p>
  </div>`,
    )
    .join('');

/** Plano de preço: o recomendado leva destaque e o selo. Itens que o plano não inclui ficam com off. */
interface Plan {
  name: Localized;
  desc: Localized;
  price: Localized;
  cta: Localized;
  featured?: boolean;
  items: readonly { text: Localized; off?: boolean }[];
}

const plans: readonly Plan[] = [
  {
    name: l('Essential', 'Essencial'),
    desc: l('For teams leaving the spreadsheet.', 'Para quem está saindo da planilha.'),
    price: l('$49', 'R$ 49'),
    cta: l('Start trial', 'Começar teste'),
    items: [
      { text: l('Up to 100 invoices a month', 'Até 100 cobranças por mês') },
      { text: l('Bank slip and Pix', 'Boleto e Pix') },
      { text: l('Email reminders', 'Lembrete por e-mail') },
      { text: l('Bank reconciliation', 'Conciliação bancária'), off: true },
      { text: l('Extra users', 'Usuários extras'), off: true },
    ],
  },
  {
    name: l('Business', 'Negócio'),
    desc: l('For teams that sell every day.', 'Para equipes que vendem todo dia.'),
    price: l('$129', 'R$ 129'),
    cta: l('Start trial', 'Começar teste'),
    featured: true,
    items: [
      { text: l('Unlimited invoices', 'Cobranças ilimitadas') },
      { text: l('Bank slip, Pix and card', 'Boleto, Pix e cartão') },
      { text: l('Email and WhatsApp reminders', 'Lembrete por e-mail e WhatsApp') },
      { text: l('Bank reconciliation', 'Conciliação bancária') },
      { text: l('Up to 5 users', 'Até 5 usuários') },
    ],
  },
  {
    name: l('Network', 'Rede'),
    desc: l('For several stores or companies.', 'Para várias lojas ou CNPJs.'),
    price: l('$349', 'R$ 349'),
    cta: l('Talk to sales', 'Falar com vendas'),
    items: [
      { text: l('Everything in Business', 'Tudo do Negócio') },
      { text: l('Several tax IDs in one dashboard', 'Vários CNPJs num painel') },
      { text: l('Reports per unit', 'Relatórios por unidade') },
      { text: l('Unlimited users', 'Usuários ilimitados') },
      { text: l('Priority support', 'Suporte prioritário') },
    ],
  },
];

const priceCards = (lang: Lang): string =>
  plans
    .map(
      (p) => `
  <div class="card price-card${p.featured ? ' card-highlight price-featured' : ''}"${p.featured ? ` data-label="${lang === 'en' ? 'Most popular' : 'Mais escolhido'}"` : ''}>
    <div class="stack stack-sm">
      <h3 class="price-name">${tr(p.name, lang)}</h3>
      <p class="text-sm text-muted">${tr(p.desc, lang)}</p>
    </div>
    <p class="price-amount"><strong>${tr(p.price, lang)}</strong><span>${lang === 'en' ? '/month' : '/mês'}</span></p>
    <a class="btn${p.featured ? ' btn-primary' : ''} btn-block" href="#">${tr(p.cta, lang)}</a>
    <ul class="check-list">
      ${p.items.map((i) => `<li${i.off ? ' class="is-off"' : ''}>${tr(i.text, lang)}</li>`).join('\n      ')}
    </ul>
  </div>`,
    )
    .join('');

/** Colunas do rodapé. */
const footerColumns: readonly { title: Localized; links: readonly Localized[] }[] = [
  { title: l('Product', 'Produto'), links: [l('Features', 'Recursos'), l('Pricing', 'Preços'), l('Updates', 'Novidades')] },
  { title: l('Company', 'Empresa'), links: [l('About', 'Sobre'), l('Blog', 'Blog'), l('Contact', 'Contato')] },
  { title: l('Legal', 'Legal'), links: [l('Terms', 'Termos'), l('Privacy', 'Privacidade'), l('LGPD', 'LGPD')] },
];

const footerNav = (lang: Lang): string =>
  footerColumns
    .map(
      (c) =>
        `<nav aria-label="${tr(c.title, lang)}"><p class="footer-title">${tr(c.title, lang)}</p><ul class="footer-links">${c.links.map((link) => `<li><a href="#">${tr(link, lang)}</a></li>`).join('')}</ul></nav>`,
    )
    .join('\n    ');

const starIcon = icon('<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9L12 2.5Z"/>', 'icon icon-fill');
const arrow = icon('<path d="M5 12h14M13 6l6 6-6 6"/>');

const page: UiDocPage = {
  slug: 'marketing',
  group: 'patterns',
  order: 1,
  title: l('Marketing sections', 'Seções de marketing'),
  description: l(
    'Hero, features, pricing, testimonials, closing call to action and footer: the parts of a sales page.',
    'Herói, recursos, preços, depoimentos, chamada final e rodapé: as peças de uma página de venda.',
  ),
  sections: [
    {
      id: 'order',
      title: l('The order of a landing page', 'A ordem de uma landing page'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            A sales page tells its story in a fixed order. Each section answers one question the visitor has:

            1. **Hero:** what is it and what do I get? (\`hero\`)
            2. **Social proof:** who else uses it? (\`logo-cloud\`, \`metric\`)
            3. **Features:** what does it do? (\`feature\`, \`bento\`)
            4. **How it works:** is it easy to start? (3 steps)
            5. **Testimonials:** does it work for someone like me? (\`testimonial\`)
            6. **Pricing:** how much does it cost? (\`price-card\`)
            7. **FAQ:** what if...? (\`accordion\`, see Content and text)
            8. **Closing call to action:** shall we start? (\`cta-band\`)
            9. **Footer:** where do I find the rest? (\`footer\`)

            Content sections use \`<section class="section">\` with a \`.container\` inside; \`section-muted\` and \`section-inverse\` alternate the background.

            The pattern classes on this page (\`hero\`, \`price-card\`, \`footer\` and the rest) ship with \`@tupik/ui-blocks\` as \`blocks.css\`, loaded after \`ui.css\`; they are no longer part of \`@tupik/ui\`. For blocks below the first screen, entrance animation belongs to \`@tupik/ui-motion\`: add \`data-motion="fade-up"\` (see Motion); without its script, or with reduced motion set in the system preferences, nothing stays hidden. Never animate the hero title.
            `,
            `
            Uma página de venda conta uma história em ordem fixa. Cada seção responde a uma pergunta do visitante:

            1. **Herói:** o que é e o que eu ganho? (\`hero\`)
            2. **Prova social:** quem mais usa? (\`logo-cloud\`, \`metric\`)
            3. **Recursos:** o que ele faz? (\`feature\`, \`bento\`)
            4. **Como funciona:** é fácil começar? (3 passos)
            5. **Depoimentos:** funciona para alguém como eu? (\`testimonial\`)
            6. **Preços:** quanto custa? (\`price-card\`)
            7. **Perguntas frequentes:** e se...? (\`accordion\`, veja Conteúdo e texto)
            8. **Chamada final:** vamos começar? (\`cta-band\`)
            9. **Rodapé:** onde acho o resto? (\`footer\`)

            Seções de conteúdo usam \`<section class="section">\` com um \`.container\` dentro; \`section-muted\` e \`section-inverse\` alternam o fundo.

            As classes de padrão desta página (\`hero\`, \`price-card\`, \`footer\` e o resto) vêm com o \`@tupik/ui-blocks\` como \`blocks.css\`, carregado depois do \`ui.css\`; elas não fazem mais parte do \`@tupik/ui\`. Para os blocos abaixo da primeira dobra, a animação de entrada é do \`@tupik/ui-motion\`: adicione \`data-motion="fade-up"\` (veja Movimento); sem o script dele, ou com movimento reduzido nas preferências do sistema, nada fica escondido. Nunca anime o título do herói.
            `,
          ),
        },
      ],
    },
    {
      id: 'type',
      title: l('Text hierarchy and section header', 'Hierarquia de texto e cabeçalho de seção'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            | Class | Use |
            | --- | --- |
            | \`.eyebrow\` | Short label above the title ("Features", "Pricing"). |
            | \`.display\` | Hero title. **One per page**, on the \`h1\`. |
            | \`.headline\` | Section title (\`h2\`). |
            | \`.title\` | Block or card title (\`h3\`). |
            | \`.lead\` | Opening paragraph, in gray and up to 40rem wide. |
            | \`.text-highlight\` | A word in the brand color. |
            | \`.text-gradient\` | A word with the brand gradient. At most one per title. |

            \`.section-header\` joins the eyebrow, \`headline\` and \`lead\` with the right spacing and bottom margin for the content; \`section-header-center\` centers it. Every section of the page starts with one. \`.pill\` is the small badge above the hero title that announces news (a \`badge\`, the text and an arrow); it is a link.
            `,
            `
            | Classe | Uso |
            | --- | --- |
            | \`.eyebrow\` | Rótulo curto acima do título ("Recursos", "Preços"). |
            | \`.display\` | Título do herói. **Um por página**, no \`h1\`. |
            | \`.headline\` | Título de seção (\`h2\`). |
            | \`.title\` | Título de bloco ou cartão (\`h3\`). |
            | \`.lead\` | Parágrafo de abertura, em cinza e com até 40rem. |
            | \`.text-highlight\` | Palavra na cor da marca. |
            | \`.text-gradient\` | Palavra com degradê da marca. Uma por título, no máximo. |

            \`.section-header\` junta o eyebrow, o \`headline\` e o \`lead\` com o espaçamento certo e a margem inferior para o conteúdo; \`section-header-center\` centraliza. Toda seção da página começa com um. \`.pill\` é o selo pequeno acima do título do herói para anunciar uma novidade (um \`badge\`, o texto e uma seta); é um link.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stack stack-lg">
  <a class="pill" href="#">
    <span class="badge badge-brand">New</span>
    Real-time Pix reconciliation
    ${icon('<path d="M5 12h14M13 6l6 6-6 6"/>', 'icon icon-sm')}
  </a>
  <div class="section-header section-header-center mb-0">
    <span class="eyebrow">Features</span>
    <h2 class="headline">Everything that happens with your money, <span class="text-gradient">in one place</span></h2>
    <p class="lead">From the invoice issued to the statement matched, every step is recorded and visible to whoever needs it.</p>
  </div>
  <h3 class="title">Bank slip, Pix and card on one link</h3>
  <p>Collections <span class="text-highlight">without rework</span>.</p>
</div>`,
            `
<div class="stack stack-lg">
  <a class="pill" href="#">
    <span class="badge badge-brand">Novo</span>
    Conciliação com Pix em tempo real
    ${icon('<path d="M5 12h14M13 6l6 6-6 6"/>', 'icon icon-sm')}
  </a>
  <div class="section-header section-header-center mb-0">
    <span class="eyebrow">Recursos</span>
    <h2 class="headline">Tudo que acontece com o dinheiro, <span class="text-gradient">num lugar só</span></h2>
    <p class="lead">Do boleto emitido até o extrato conciliado, cada etapa fica registrada e visível para quem precisa.</p>
  </div>
  <h3 class="title">Boleto, Pix e cartão no mesmo link</h3>
  <p>Cobranças <span class="text-highlight">sem retrabalho</span>.</p>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'hero',
      title: l('Hero', 'Herói'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.hero` opens the page. Inside it, `.container` and `.hero-content` (stacked, aligned to the left). `hero-center` centers everything. `.hero-actions` holds the buttons (**two at most**: one primary and one secondary), and `.hero-note` the small trust line ("No credit card required"). `.hero-glow` and `.hero-grid` are optional decorative backgrounds, marked with `aria-hidden="true"`.',
            '`.hero` abre a página. Dentro, `.container` e `.hero-content` (empilhado, alinhado à esquerda). `hero-center` centraliza tudo. `.hero-actions` guarda os botões (**no máximo dois**: um primário e um secundário) e `.hero-note` o texto pequeno de confiança ("Sem cartão de crédito"). `.hero-glow` e `.hero-grid` são fundos decorativos opcionais, marcados com `aria-hidden="true"`.',
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 560,
          html: l(
            `
<section class="hero hero-center">
  <div class="hero-grid" aria-hidden="true"></div>
  <div class="hero-glow" aria-hidden="true"></div>
  <div class="container">
    <div class="hero-content" data-motion="fade-up">
      <a class="pill" href="#">
        <span class="badge badge-brand">New</span>
        Real-time Pix reconciliation
        ${icon('<path d="M5 12h14M13 6l6 6-6 6"/>', 'icon icon-sm')}
      </a>
      <h1 class="display max-w-4xl">Billing and cash flow for your business, <span class="text-gradient">without a spreadsheet</span></h1>
      <p class="lead">Fluxo issues bank slips and Pix, reminds customers before the due date, and shows what comes in and goes out each month.</p>
      <div class="hero-actions">
        <a class="btn btn-primary btn-lg" href="#">Start a 14-day trial ${arrow}</a>
        <a class="btn btn-lg" href="#">See the dashboard</a>
      </div>
      <p class="hero-note">No credit card required. Cancel anytime.</p>
    </div>
  </div>
</section>`,
            `
<section class="hero hero-center">
  <div class="hero-grid" aria-hidden="true"></div>
  <div class="hero-glow" aria-hidden="true"></div>
  <div class="container">
    <div class="hero-content" data-motion="fade-up">
      <a class="pill" href="#">
        <span class="badge badge-brand">Novo</span>
        Conciliação com Pix em tempo real
        ${icon('<path d="M5 12h14M13 6l6 6-6 6"/>', 'icon icon-sm')}
      </a>
      <h1 class="display max-w-4xl">Cobrança e caixa da sua empresa, <span class="text-gradient">sem planilha</span></h1>
      <p class="lead">O Fluxo emite boletos e Pix, avisa o cliente antes do vencimento e mostra quanto entra e sai no mês.</p>
      <div class="hero-actions">
        <a class="btn btn-primary btn-lg" href="#">Começar teste de 14 dias ${arrow}</a>
        <a class="btn btn-lg" href="#">Ver o painel</a>
      </div>
      <p class="hero-note">Sem cartão de crédito. Cancele quando quiser.</p>
    </div>
  </div>
</section>`,
          ),
        },
      ],
    },
    {
      id: 'screenshot',
      title: l('Product screenshot', 'Captura de tela do produto'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'A `.screenshot` puts a framed, shadowed box around an image or a real slice of the interface. The first child is the window; `.browser-bar` draws the bar with three dots. Prefer building the preview from the components themselves (such as `stat` and `bars`): it stays sharp on any screen and in dark mode.',
            '`.screenshot` põe uma moldura com sombra em volta de uma imagem ou de um pedaço real da interface. O primeiro filho é a janela; `.browser-bar` desenha a barra com três pontos. Prefira montar a prévia com os próprios componentes (como `stat` e `bars`): ela fica nítida em qualquer tela e no tema escuro.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="screenshot">
  <div>
    <div class="browser-bar" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="p-6 stack">
      <div class="grid sm:grid-cols-3 gap-4">
        <div class="stat"><span class="stat-label">Received in March</span><span class="stat-value">$48,230</span><span class="stat-footer"><span class="stat-delta" data-trend="up">12.4%</span> vs. February</span></div>
        <div class="stat"><span class="stat-label">To receive</span><span class="stat-value">$12,910</span></div>
        <div class="stat"><span class="stat-label">Late payments</span><span class="stat-value">2.1%</span></div>
      </div>
      <div class="bars" style="--h: 6rem">
        <span style="--v:.5" data-label="Jan"></span><span style="--v:.7" data-label="Feb"></span><span style="--v:.9" data-label="Mar"></span>
      </div>
    </div>
  </div>
</div>`,
            `
<div class="screenshot">
  <div>
    <div class="browser-bar" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="p-6 stack">
      <div class="grid sm:grid-cols-3 gap-4">
        <div class="stat"><span class="stat-label">Recebido em março</span><span class="stat-value">R$ 48.230</span><span class="stat-footer"><span class="stat-delta" data-trend="up">12,4%</span> vs. fevereiro</span></div>
        <div class="stat"><span class="stat-label">A receber</span><span class="stat-value">R$ 12.910</span></div>
        <div class="stat"><span class="stat-label">Inadimplência</span><span class="stat-value">2,1%</span></div>
      </div>
      <div class="bars" style="--h: 6rem">
        <span style="--v:.5" data-label="Jan"></span><span style="--v:.7" data-label="Fev"></span><span style="--v:.9" data-label="Mar"></span>
      </div>
    </div>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'social-proof',
      title: l('Social proof: logos and numbers', 'Prova social: logos e números'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'A `.logo-cloud` lines up customer names or logos in gray, quieter than the content. `.metric` shows a large number with a caption; use 3 or 4 side by side in a `grid`. Only use customers and numbers you can prove.',
            '`.logo-cloud` alinha nomes ou logos de clientes em cinza, num tom mais discreto que o conteúdo. `.metric` mostra um número grande com legenda; use 3 ou 4 lado a lado numa `grid`. Só use clientes e números que você consiga comprovar.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stack stack-lg text-center">
  <p class="text-sm text-subtle">Over 3,200 small businesses get paid through Fluxo</p>
  <div class="logo-cloud">
    <span>Padaria Aurora</span><span>Nexo Contábil</span><span>Studio Lume</span><span>Casa Verde</span><span>Ponto Café</span>
  </div>
  <div class="grid grid-cols-3 gap-6 max-w-2xl mx-auto">
    <div class="metric"><strong data-count-to="3200">3,200</strong><span>active businesses</span></div>
    <div class="metric"><strong data-count-to="41" data-count-prefix="$" data-count-suffix="M">$41M</strong><span>collected in 2025</span></div>
    <div class="metric"><strong data-count-to="4" data-count-suffix=" h">4 h</strong><span>saved per week</span></div>
  </div>
</div>`,
            `
<div class="stack stack-lg text-center">
  <p class="text-sm text-subtle">Mais de 3.200 pequenas empresas recebem pelo Fluxo</p>
  <div class="logo-cloud">
    <span>Padaria Aurora</span><span>Nexo Contábil</span><span>Studio Lume</span><span>Casa Verde</span><span>Ponto Café</span>
  </div>
  <div class="grid grid-cols-3 gap-6 max-w-2xl mx-auto">
    <div class="metric"><strong data-count-to="3200">3.200</strong><span>empresas ativas</span></div>
    <div class="metric"><strong data-count-to="41" data-count-prefix="R$ " data-count-suffix=" mi">R$ 41 mi</strong><span>cobrados em 2025</span></div>
    <div class="metric"><strong data-count-to="4" data-count-suffix=" h">4 h</strong><span>economizadas por semana</span></div>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'features',
      title: l('Features', 'Recursos'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'A `.feature` stacks an icon, a `feature-title` and a `feature-text`. Put them inside `.grid-auto` for a grid that adjusts itself, 3 to 6 items. The icon goes in a `.icon-box`. With `feature-inline` (last example) the icon sits beside the text, good for more compact lists.',
            '`.feature` empilha ícone, `feature-title` e `feature-text`. Coloque dentro de `.grid-auto` para uma grade que se ajusta sozinha, 3 a 6 itens. O ícone fica num `.icon-box`. Com `feature-inline` (último exemplo) o ícone vai ao lado do texto, bom para listas mais compactas.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stack stack-lg">
  <div class="grid-auto" data-stagger="fade-up">${featureGrid('en')}
  </div>
  <div class="feature feature-inline">
    <span class="icon-box">${icon('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>')}</span>
    <h3 class="feature-title">Role-based access</h3>
    <p class="feature-text">The accountant sees the statement, the salesperson sees only their own invoices.</p>
  </div>
</div>`,
            `
<div class="stack stack-lg">
  <div class="grid-auto" data-stagger="fade-up">${featureGrid('pt')}
  </div>
  <div class="feature feature-inline">
    <span class="icon-box">${icon('<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>')}</span>
    <h3 class="feature-title">Acesso por papel</h3>
    <p class="feature-text">O contador vê o extrato, o vendedor só as próprias cobranças.</p>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'bento',
      title: l('Bento grid', 'Bento'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'A grid of blocks in different sizes to highlight 4 to 6 features. From medium screens up it has 6 columns: each item takes 2; `bento-wide` takes 4, `bento-half` takes 3 and `bento-full` the whole row. On phones everything stacks. The blocks are plain `.card`s; `card-inverse` gives one dark block for contrast.',
            'Grade de blocos de tamanhos diferentes para destacar 4 a 6 recursos. A partir de telas médias são 6 colunas: cada item ocupa 2; `bento-wide` ocupa 4, `bento-half` ocupa 3 e `bento-full` a linha toda. No celular tudo empilha. Os blocos são `.card` simples; `card-inverse` dá um bloco escuro para contraste.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="bento">
  <article class="card bento-wide">
    <div class="card-body stack">
      <span class="icon-box">${icon('<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>')}</span>
      <h3 class="title">Bank slip, Pix and card on one link</h3>
      <p class="text-muted max-w-xl">Send one link and the customer picks how to pay. Fluxo closes the invoice when the money lands.</p>
    </div>
  </article>
  <article class="card"><div class="card-body feature"><span class="icon-box">${icon('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>')}</span><h3 class="feature-title">Reminders</h3><p class="feature-text">Email and WhatsApp, in the right tone.</p></div></article>
  <article class="card"><div class="card-body feature"><span class="icon-box">${icon('<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>')}</span><h3 class="feature-title">Projected cash</h3><p class="feature-text">The balance for the next 90 days.</p></div></article>
  <article class="card card-inverse bento-wide">
    <div class="card-body stack">
      <h3 class="title">Reconciliation that closes on its own</h3>
      <p class="card-description">What does not match becomes a short list to review.</p>
    </div>
  </article>
</div>`,
            `
<div class="bento">
  <article class="card bento-wide">
    <div class="card-body stack">
      <span class="icon-box">${icon('<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>')}</span>
      <h3 class="title">Boleto, Pix e cartão no mesmo link</h3>
      <p class="text-muted max-w-xl">Mande um link só e o cliente escolhe como pagar. O Fluxo baixa a cobrança quando o dinheiro cai.</p>
    </div>
  </article>
  <article class="card"><div class="card-body feature"><span class="icon-box">${icon('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/>')}</span><h3 class="feature-title">Lembretes</h3><p class="feature-text">E-mail e WhatsApp, no tom certo.</p></div></article>
  <article class="card"><div class="card-body feature"><span class="icon-box">${icon('<path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/>')}</span><h3 class="feature-title">Caixa projetado</h3><p class="feature-text">Saldo dos próximos 90 dias.</p></div></article>
  <article class="card card-inverse bento-wide">
    <div class="card-body stack">
      <h3 class="title">Conciliação que fecha sozinha</h3>
      <p class="card-description">O que não bater vira uma lista curta para revisar.</p>
    </div>
  </article>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'pricing',
      title: l('Plans and pricing', 'Planos e preços'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'One `.card.price-card` per plan, in a 3-column grid. Inside: `price-name` and a description, `price-amount` (the value in a `<strong>` and the period in a `<span>`), a `btn-block` button and the `.check-list` (benefits with a check in the brand color; an item the plan does **not** include takes `li.is-off`, with faded text, and stays in the list so visitors can compare). The recommended plan takes `card-highlight price-featured` with `data-label="Most popular"`, which draws the badge on top. Only **one** plan is featured, with the only `btn-primary` of the group. A `.segmented` control above the grid switches the billing period; the classes only draw the control, and your script changes the prices.',
            'Um `.card.price-card` por plano, numa grade de 3 colunas. Dentro: `price-name` e descrição, `price-amount` (valor em `<strong>` e periodicidade em `<span>`), um botão `btn-block` e a `.check-list` (benefícios com um check na cor da marca; o item que o plano **não** inclui leva `li.is-off`, com texto esmaecido, e continua na lista para o visitante comparar). O plano recomendado leva `card-highlight price-featured` com `data-label="Mais escolhido"`, que desenha o selo no topo. Só **um** plano em destaque, com o único `btn-primary` do grupo. Um controle `.segmented` acima da grade troca o período de cobrança; as classes só desenham o controle, e o seu script troca os preços.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `<div class="cluster justify-center mb-8">
  <div class="segmented" role="radiogroup" aria-label="Billing period">
    <label><input type="radio" name="period" checked /><span>Monthly</span></label>
    <label><input type="radio" name="period" /><span>Yearly, 2 months free</span></label>
  </div>
</div>
<div class="grid gap-6 lg:grid-cols-3 items-stretch">${priceCards('en')}
</div>`,
            `<div class="cluster justify-center mb-8">
  <div class="segmented" role="radiogroup" aria-label="Período de cobrança">
    <label><input type="radio" name="periodo" checked /><span>Mensal</span></label>
    <label><input type="radio" name="periodo" /><span>Anual, 2 meses grátis</span></label>
  </div>
</div>
<div class="grid gap-6 lg:grid-cols-3 items-stretch">${priceCards('pt')}
</div>`,
          ),
        },
      ],
    },
    {
      id: 'testimonials',
      title: l('Testimonials', 'Depoimentos'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'A `.testimonial` inside a `.card.card-flat` holds the stars, the quote and the person. The stars use `.stars` with an `aria-label` ("5 out of 5 stars"). The author uses `.person` with name, company and city. Use testimonials from real customers with a concrete result, and place them inside `.grid-auto`.',
            'Um `.testimonial` num `.card.card-flat` reúne as estrelas, a citação e a pessoa. As estrelas usam `.stars` com `aria-label` ("5 de 5 estrelas"). A autoria usa `.person` com nome, empresa e cidade. Use depoimentos de clientes reais, com resultado concreto, e coloque-os dentro de `.grid-auto`.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid-auto">
  <figure class="card card-flat"><div class="card-body testimonial">
    <div class="stack">
      <div class="stars" role="img" aria-label="5 out of 5 stars">${starIcon}${starIcon}${starIcon}${starIcon}${starIcon}</div>
      <blockquote>"Late payments dropped by half in the second month. The WhatsApp reminder did the work I used to do calling each customer."</blockquote>
    </div>
    <figcaption class="person"><span class="avatar" aria-hidden="true">MA</span><span><span class="person-name block">Marina Alves</span><span class="person-meta block">Studio Lume, Curitiba</span></span></figcaption>
  </div></figure>
  <figure class="card card-flat"><div class="card-body testimonial">
    <blockquote>"I close the month in an afternoon. It used to take three days matching the statement against the spreadsheet."</blockquote>
    <figcaption class="person"><span class="avatar avatar-accent" aria-hidden="true">RT</span><span><span class="person-name block">Rafael Teixeira</span><span class="person-meta block">Nexo Contábil, Recife</span></span></figcaption>
  </div></figure>
</div>`,
            `
<div class="grid-auto">
  <figure class="card card-flat"><div class="card-body testimonial">
    <div class="stack">
      <div class="stars" role="img" aria-label="5 de 5 estrelas">${starIcon}${starIcon}${starIcon}${starIcon}${starIcon}</div>
      <blockquote>"A inadimplência caiu pela metade no segundo mês. O lembrete por WhatsApp fez o trabalho que eu fazia ligando um por um."</blockquote>
    </div>
    <figcaption class="person"><span class="avatar" aria-hidden="true">MA</span><span><span class="person-name block">Marina Alves</span><span class="person-meta block">Studio Lume, Curitiba</span></span></figcaption>
  </div></figure>
  <figure class="card card-flat"><div class="card-body testimonial">
    <blockquote>"Fecho o mês em uma tarde. Antes eram três dias cruzando extrato com planilha."</blockquote>
    <figcaption class="person"><span class="avatar avatar-accent" aria-hidden="true">RT</span><span><span class="person-name block">Rafael Teixeira</span><span class="person-meta block">Nexo Contábil, Recife</span></span></figcaption>
  </div></figure>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'cta-band',
      title: l('Closing call to action', 'Chamada final'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.cta-band` closes the page with a dark background and a soft glow: a `headline`, a `lead` and up to two buttons. `cta-band-brand` uses the brand color instead of the dark. Repeat the main action from the hero.',
            '`.cta-band` fecha a página com fundo escuro e brilho suave: um `headline`, um `lead` e até dois botões. `cta-band-brand` usa a cor da marca no lugar do escuro. Repita a mesma ação principal do herói.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="cta-band">
  <h2 class="headline max-w-2xl">Start getting paid on time from this month</h2>
  <p class="lead">Create your account, issue the first invoice and watch the reminder go out. It takes under ten minutes.</p>
  <div class="cluster justify-center">
    <a class="btn btn-inverse btn-lg" href="#">Start free trial</a>
    <a class="btn btn-ghost btn-lg text-on-inverse" href="#">Book a demo</a>
  </div>
</div>
<div class="cta-band cta-band-brand mt-6">
  <h2 class="headline max-w-2xl">Ready to stop chasing payments by hand?</h2>
  <a class="btn btn-inverse btn-lg" href="#">Create a free account</a>
</div>`,
            `
<div class="cta-band">
  <h2 class="headline max-w-2xl">Receba no dia certo a partir deste mês</h2>
  <p class="lead">Crie a conta, emita a primeira cobrança e veja o lembrete chegando. Leva menos de dez minutos.</p>
  <div class="cluster justify-center">
    <a class="btn btn-inverse btn-lg" href="#">Começar teste grátis</a>
    <a class="btn btn-ghost btn-lg text-on-inverse" href="#">Agendar demonstração</a>
  </div>
</div>
<div class="cta-band cta-band-brand mt-6">
  <h2 class="headline max-w-2xl">Pronto para parar de cobrar no braço?</h2>
  <a class="btn btn-inverse btn-lg" href="#">Criar conta grátis</a>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'footer',
      title: l('Footer', 'Rodapé'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'A `.footer` holds a `.footer-grid` with the brand (`.footer-brand`) and columns of links (`footer-title` and `.footer-links`), and a `.footer-bottom` with the copyright and legal links. Each column is a `<nav>` with an `aria-label`. `--cols` sets the number of link columns on large screens.',
            '`.footer` leva `.footer-grid` com a marca (`.footer-brand`) e colunas de links (`footer-title` e `.footer-links`), e `.footer-bottom` com os direitos autorais e os links legais. Cada coluna é um `<nav>` com `aria-label`. `--cols` ajusta o número de colunas de links em telas grandes.',
          ),
        },
        {
          kind: 'example',
          frame: 'iframe',
          height: 420,
          html: l(
            `
<footer class="footer">
  <div class="container">
    <div class="footer-grid" style="--cols: 3">
      <div class="footer-brand">
        <a class="navbar-brand" href="#">Fluxo</a>
        <p>Billing, cash flow and reconciliation for small businesses.</p>
      </div>
      ${footerNav('en')}
    </div>
    <div class="footer-bottom">
      <span>© 2026 Fluxo Technology Ltd.</span>
      <span>Made with Tupik UI</span>
    </div>
  </div>
</footer>`,
            `
<footer class="footer">
  <div class="container">
    <div class="footer-grid" style="--cols: 3">
      <div class="footer-brand">
        <a class="navbar-brand" href="#">Fluxo</a>
        <p>Cobrança, caixa e conciliação para pequenas empresas brasileiras.</p>
      </div>
      ${footerNav('pt')}
    </div>
    <div class="footer-bottom">
      <span>© 2026 Fluxo Tecnologia Ltda.</span>
      <span>Feito com Tupik UI</span>
    </div>
  </div>
</footer>`,
          ),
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
            - One idea per section. If a section needs two explanations, it is two sections.
            - The title states the **benefit**, not the name of the feature: "Get paid on the right day", not "Billing module".
            - In the hero, at most **2 buttons**: a \`btn-primary\` and a secondary one. The same main action comes back in the closing call to action.
            - One \`display\` and one \`h1\` per page. Sections use \`headline\` in an \`h2\`; cards use \`title\` or \`feature-title\` in an \`h3\`.
            - Use real, specific numbers ("3,200 businesses", "4 h a week"). No "thousands of happy customers" without data behind it.
            - Only one plan is featured, and the button text says what happens ("Start trial", "Talk to sales").
            - Alternate the section backgrounds (\`section\`, \`section-muted\`) to separate blocks without lines.
            - Images and logos need an \`alt\`; purely decorative elements (\`hero-glow\`, \`hero-grid\`) take \`aria-hidden="true"\`.
            - Show the price with its period and no asterisk. Conditions go in a supporting line below.
            - Entrances below the first screen use \`data-motion\` from \`@tupik/ui-motion\`, never on the hero title.
            `,
            `
            - Uma ideia por seção. Se a seção precisa de duas explicações, são duas seções.
            - O título diz o **benefício**, não o nome do recurso: "Receba no dia certo", não "Módulo de cobranças".
            - No herói, no máximo **2 botões**: um \`btn-primary\` e um secundário. A mesma ação principal volta na chamada final.
            - Um só \`display\` e um só \`h1\` por página. Seções usam \`headline\` em \`h2\`; cards usam \`title\` ou \`feature-title\` em \`h3\`.
            - Use números reais e específicos ("3.200 empresas", "4 h por semana"). Nada de "milhares de clientes satisfeitos" sem dado por trás.
            - Só um plano em destaque, e o texto do botão diz o que acontece ("Começar teste", "Falar com vendas").
            - Alterne o fundo das seções (\`section\`, \`section-muted\`) para separar blocos sem linhas.
            - Imagens e logos precisam de \`alt\`; elementos só decorativos (\`hero-glow\`, \`hero-grid\`) levam \`aria-hidden="true"\`.
            - Mostre o preço com a periodicidade e sem asterisco. Condições vão numa linha de apoio abaixo.
            - Entradas abaixo da primeira dobra usam \`data-motion\` do \`@tupik/ui-motion\`, nunca no título do herói.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
