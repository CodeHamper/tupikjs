import { l } from '../../i18n';
import type { UiDocPage } from '../types';

/** Cartões e avatares: a superfície base da interface e os avatares de pessoas. */
const page: UiDocPage = {
  slug: 'cards',
  group: 'components',
  order: 3,
  title: l('Cards and avatars', 'Cartões e avatares'),
  description: l(
    'The base surface of the interface, with optional header, body and footer, and avatars for people.',
    'A superfície base da interface, com cabeçalho, corpo e rodapé opcionais, e avatares para pessoas.',
  ),
  sections: [
    {
      id: 'anatomy',
      title: l('Card anatomy', 'Anatomia do cartão'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`.card\` is only the surface. Inside it, every part is optional: \`.card-header\` (title and action), \`.card-body\` (content) and \`.card-footer\` (actions). The title and description live in \`.card-title\` and \`.card-description\`.

            A card without a header or footer is just \`.card\` + \`.card-body\`.
            `,
            `
            \`.card\` é só a superfície. Dentro dele, todas as partes são opcionais: \`.card-header\` (título e ação), \`.card-body\` (conteúdo) e \`.card-footer\` (ações). Título e descrição ficam em \`.card-title\` e \`.card-description\`.

            Um cartão sem cabeçalho nem rodapé é só \`.card\` + \`.card-body\`.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<article class="card max-w-md">
  <div class="card-header">
    <div>
      <h3 class="card-title">Invoices this month</h3>
      <p class="card-description">November 2026</p>
    </div>
    <span class="badge badge-success">On track</span>
  </div>
  <div class="card-body">
    <p>You received <strong>$8,420.00</strong> from 32 customers. 4 invoices are due this week.</p>
  </div>
  <div class="card-footer">
    <button class="btn btn-sm" type="button">Export</button>
    <button class="btn btn-primary btn-sm" type="button">View invoices</button>
  </div>
</article>`,
            `
<article class="card max-w-md">
  <div class="card-header">
    <div>
      <h3 class="card-title">Cobranças do mês</h3>
      <p class="card-description">Novembro de 2026</p>
    </div>
    <span class="badge badge-success">Em dia</span>
  </div>
  <div class="card-body">
    <p>Você recebeu <strong>R$ 8.420,00</strong> de 32 clientes. Faltam 4 cobranças a vencer nesta semana.</p>
  </div>
  <div class="card-footer">
    <button class="btn btn-sm" type="button">Exportar</button>
    <button class="btn btn-primary btn-sm" type="button">Ver cobranças</button>
  </div>
</article>`,
          ),
        },
      ],
    },
    {
      id: 'modifiers',
      title: l('Density and surface', 'Densidade e superfície'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            | Class | Effect |
            | --- | --- |
            | \`card-compact\` | Smaller inner padding (16px). Dense lists and panels. |
            | \`card-spacious\` | Larger inner padding (32px). Highlights and screens with few items. |
            | \`card-flat\` | No shadow. A card inside an area that is already raised. |
            | \`card-muted\` | Neutral background, no border. Secondary information. |
            | \`card-elevated\` | Stronger shadow. A single item that must stand out from the page. |
            | \`card-inverse\` | Dark background, light text. Calls to action and highlighted metrics. |
            | \`card-highlight\` | Brand-colored border. Recommended plan, active item. |
            `,
            `
            | Classe | Efeito |
            | --- | --- |
            | \`card-compact\` | Espaçamento interno menor (16px). Listas e painéis densos. |
            | \`card-spacious\` | Espaçamento interno maior (32px). Destaques e telas com poucos itens. |
            | \`card-flat\` | Sem sombra. Cartão dentro de uma área já elevada. |
            | \`card-muted\` | Fundo neutro, sem borda. Informação secundária. |
            | \`card-elevated\` | Sombra mais forte. Um único item que precisa se destacar da página. |
            | \`card-inverse\` | Fundo escuro, texto claro. Chamadas e métricas de destaque. |
            | \`card-highlight\` | Borda na cor da marca. Plano recomendado, item ativo. |
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid gap-4 md:grid-cols-3">
  <div class="card card-compact">
    <div class="card-body">
      <h3 class="card-title">Compact</h3>
      <p class="card-description">12 new customers today.</p>
    </div>
  </div>
  <div class="card card-muted">
    <div class="card-body">
      <h3 class="card-title">Muted</h3>
      <p class="card-description">Tip: add the finance team's email.</p>
    </div>
  </div>
  <div class="card card-elevated">
    <div class="card-body">
      <h3 class="card-title">Elevated</h3>
      <p class="card-description">An invoice is open until Friday.</p>
    </div>
  </div>
  <div class="card card-inverse">
    <div class="card-body">
      <h3 class="card-title">Inverse</h3>
      <p class="card-description">Monthly goal: 87% complete.</p>
    </div>
  </div>
  <div class="card card-highlight">
    <div class="card-body">
      <h3 class="card-title">Highlight</h3>
      <p class="card-description">Recommended plan for your team.</p>
    </div>
  </div>
  <div class="card card-flat card-spacious">
    <div class="card-body">
      <h3 class="card-title">Flat and spacious</h3>
      <p class="card-description">No shadow, more room to breathe.</p>
    </div>
  </div>
</div>`,
            `
<div class="grid gap-4 md:grid-cols-3">
  <div class="card card-compact">
    <div class="card-body">
      <h3 class="card-title">Compacto</h3>
      <p class="card-description">12 clientes novos hoje.</p>
    </div>
  </div>
  <div class="card card-muted">
    <div class="card-body">
      <h3 class="card-title">Suave</h3>
      <p class="card-description">Dica: cadastre o e-mail do financeiro.</p>
    </div>
  </div>
  <div class="card card-elevated">
    <div class="card-body">
      <h3 class="card-title">Elevado</h3>
      <p class="card-description">Cobrança aberta até sexta-feira.</p>
    </div>
  </div>
  <div class="card card-inverse">
    <div class="card-body">
      <h3 class="card-title">Inverso</h3>
      <p class="card-description">Meta do mês: 87% concluída.</p>
    </div>
  </div>
  <div class="card card-highlight">
    <div class="card-body">
      <h3 class="card-title">Destaque</h3>
      <p class="card-description">Plano recomendado para sua equipe.</p>
    </div>
  </div>
  <div class="card card-flat card-spacious">
    <div class="card-body">
      <h3 class="card-title">Sem sombra e amplo</h3>
      <p class="card-description">Sem sombra, com mais respiro.</p>
    </div>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'media',
      title: l('Card with an image', 'Cartão com imagem'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.card-media` fills the top of the card at a 16:9 ratio. Change the ratio with `--ratio`: `style="--ratio: 4 / 3"`. The image always takes a descriptive `alt`, or `alt=""` when it only decorates.',
            '`.card-media` ocupa o topo do cartão com proporção 16/9. Troque a proporção com `--ratio`: `style="--ratio: 4 / 3"`. A imagem sempre leva `alt` descritivo, ou `alt=""` quando ela só decora.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<article class="card max-w-sm">
  <div class="card-media" style="--ratio: 16 / 9"></div>
  <div class="card-body">
    <h3 class="card-title">How to cut late payments</h3>
    <p class="card-description">Five changes to your reminder schedule that work for small businesses.</p>
  </div>
</article>`,
            `
<article class="card max-w-sm">
  <div class="card-media" style="--ratio: 16 / 9"></div>
  <div class="card-body">
    <h3 class="card-title">Como reduzir a inadimplência</h3>
    <p class="card-description">Cinco ajustes na régua de cobrança que funcionam para pequenas empresas.</p>
  </div>
</article>`,
          ),
        },
      ],
    },
    {
      id: 'clickable',
      title: l('Clickable card', 'Cartão clicável'),
      blocks: [
        {
          kind: 'md',
          text: l(
            'When the whole card leads to another page, use `.card-interactive` on the card and `.card-link` on the **only** main link. The link stretches over the whole card, so there is a single focus target and a single thing for screen readers to announce.\n\nDo not put other buttons or links inside a clickable card: they would sit under the stretched link.',
            'Quando o cartão inteiro leva a outra página, use `.card-interactive` no cartão e `.card-link` no **único** link principal. O link estica sobre o cartão todo, então há um só ponto de foco e um só texto para o leitor de tela anunciar.\n\nNão coloque outros botões ou links dentro de um cartão clicável: eles ficariam por baixo do link esticado.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="grid gap-4 md:grid-cols-2">
  <article class="card card-interactive">
    <div class="card-body stack stack-sm">
      <span class="icon-box">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/></svg>
      </span>
      <h3 class="card-title"><a class="card-link" href="#">Financial report</a></h3>
      <p class="card-description">Revenue, expenses and late payments by period.</p>
    </div>
  </article>
  <article class="card card-interactive">
    <div class="card-body stack stack-sm">
      <span class="icon-box">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c1.9.7 3.1 2.6 3.5 5.5"/></svg>
      </span>
      <h3 class="card-title"><a class="card-link" href="#">Team and permissions</a></h3>
      <p class="card-description">Invite people and decide what each one can see.</p>
    </div>
  </article>
</div>`,
            `
<div class="grid gap-4 md:grid-cols-2">
  <article class="card card-interactive">
    <div class="card-body stack stack-sm">
      <span class="icon-box">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-6"/></svg>
      </span>
      <h3 class="card-title"><a class="card-link" href="#">Relatório financeiro</a></h3>
      <p class="card-description">Receitas, despesas e inadimplência por período.</p>
    </div>
  </article>
  <article class="card card-interactive">
    <div class="card-body stack stack-sm">
      <span class="icon-box">
        <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c1.9.7 3.1 2.6 3.5 5.5"/></svg>
      </span>
      <h3 class="card-title"><a class="card-link" href="#">Equipe e permissões</a></h3>
      <p class="card-description">Convide pessoas e defina o que cada uma pode ver.</p>
    </div>
  </article>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'icon-box',
      title: l('Icon box', 'Caixa de ícone'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.icon-box` holds an icon in feature cards. Variants: `icon-box-lg` (48px), `icon-box-solid` (solid brand color) and `icon-box-neutral`. For a custom size, set `--size`. The icon inside is decorative (`aria-hidden`).',
            '`.icon-box` abriga um ícone em cartões de recursos. Variações: `icon-box-lg` (48px), `icon-box-solid` (cor da marca sólida) e `icon-box-neutral`. Para outro tamanho, defina `--size`. O ícone dentro é decorativo (`aria-hidden`).',
          ),
        },
        {
          kind: 'example',
          html: `
<span class="icon-box">
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>
</span>
<span class="icon-box icon-box-lg">
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>
</span>
<span class="icon-box icon-box-solid">
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/></svg>
</span>
<span class="icon-box icon-box-neutral">
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/></svg>
</span>`,
        },
      ],
    },
    {
      id: 'avatars',
      title: l('Avatars', 'Avatares'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`.avatar\` shows a photo (\`img\`) or the person's initials. Sizes: \`avatar-xs\` (24px), \`avatar-sm\` (32px), the default (40px), \`avatar-lg\` (48px), \`avatar-xl\` (64px) and \`avatar-2xl\` (96px).

            Colors for initials: default (brand), \`avatar-neutral\` and \`avatar-accent\`. \`avatar-square\` swaps the circle for a rounded square (companies and shops).

            A photo takes an \`alt\` with the name. Initials are visible text, so they are already read out; if the person appears without a name beside them, add an \`aria-label\`.
            `,
            `
            \`.avatar\` mostra uma foto (\`img\`) ou as iniciais da pessoa. Tamanhos: \`avatar-xs\` (24px), \`avatar-sm\` (32px), padrão (40px), \`avatar-lg\` (48px), \`avatar-xl\` (64px) e \`avatar-2xl\` (96px).

            Cores para iniciais: padrão (marca), \`avatar-neutral\` e \`avatar-accent\`. \`avatar-square\` troca o círculo por um quadrado arredondado (empresas e lojas).

            A foto leva \`alt\` com o nome. Iniciais são texto visível, então já são lidas; se a pessoa aparecer sem o nome ao lado, acrescente \`aria-label\`.
            `,
          ),
        },
        {
          kind: 'example',
          html: `
<span class="avatar avatar-xs">AL</span>
<span class="avatar avatar-sm">JP</span>
<span class="avatar">MS</span>
<span class="avatar avatar-lg avatar-accent">RC</span>
<span class="avatar avatar-xl avatar-neutral">TB</span>
<span class="avatar avatar-lg avatar-square" aria-label="Boa Massa Bakery">BM</span>`,
        },
      ],
    },
    {
      id: 'status-group',
      title: l('Presence and group', 'Presença e grupo'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.avatar-status` is the presence dot in the corner of the avatar. It only conveys color: add text such as "Online" outside the avatar when the state matters. `.avatar-group` overlaps several avatars to show who takes part. End it with a "+3" avatar for the rest.',
            '`.avatar-status` é a bolinha de presença no canto do avatar. Ela só indica cor: acrescente texto como "Online" fora do avatar quando o estado importar. `.avatar-group` sobrepõe vários avatares para mostrar quem participa. Termine com um avatar "+3" para as demais pessoas.',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<span class="avatar avatar-lg">
  MS
  <span class="avatar-status"></span>
</span>
<div class="avatar-group" role="group" aria-label="Project team: Ana, João, Marta and 3 more people">
  <span class="avatar avatar-sm">AL</span>
  <span class="avatar avatar-sm avatar-accent">JP</span>
  <span class="avatar avatar-sm avatar-neutral">MS</span>
  <span class="avatar avatar-sm">+3</span>
</div>`,
            `
<span class="avatar avatar-lg">
  MS
  <span class="avatar-status"></span>
</span>
<div class="avatar-group" role="group" aria-label="Equipe do projeto: Ana, João, Marta e mais 3 pessoas">
  <span class="avatar avatar-sm">AL</span>
  <span class="avatar avatar-sm avatar-accent">JP</span>
  <span class="avatar avatar-sm avatar-neutral">MS</span>
  <span class="avatar avatar-sm">+3</span>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'person',
      title: l('Person in lists', 'Pessoa em listas'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.person` puts an avatar, `.person-name` and `.person-meta` in one row. Long text is cut with an ellipsis. Use it in team lists, conversation headers and table rows.',
            '`.person` junta avatar, `.person-name` e `.person-meta` numa linha. O texto longo é cortado com reticências. Use em listas de equipe, cabeçalhos de conversa e linhas de tabela.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="card max-w-md">
  <div class="card-body stack">
    <div class="person">
      <span class="avatar">AL</span>
      <div>
        <p class="person-name">Ana Lima</p>
        <p class="person-meta">Finance, ana@boabakery.com</p>
      </div>
    </div>
    <div class="person">
      <span class="avatar avatar-accent">JP</span>
      <div>
        <p class="person-name">João Pereira</p>
        <p class="person-meta">Customer support, last seen today</p>
      </div>
    </div>
  </div>
</div>`,
            `
<div class="card max-w-md">
  <div class="card-body stack">
    <div class="person">
      <span class="avatar">AL</span>
      <div>
        <p class="person-name">Ana Lima</p>
        <p class="person-meta">Financeiro, ana@boamassa.com.br</p>
      </div>
    </div>
    <div class="person">
      <span class="avatar avatar-accent">JP</span>
      <div>
        <p class="person-name">João Pereira</p>
        <p class="person-meta">Atendimento, último acesso hoje</p>
      </div>
    </div>
  </div>
</div>`,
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
            - Do not nest cards. Inside a \`.card\`, separate blocks with dividers, \`.stack\` or \`.card-muted\`, and only when there is a clear group of secondary information.
            - One surface level per area: a panel is a card, not a card inside a card inside the page.
            - In grids, every card in the row gets the same modifier. Only one \`card-highlight\` per group.
            - A clickable card has a single \`.card-link\` and no other control inside.
            - The card title is a real heading (\`h2\`, \`h3\`), placed correctly in the page hierarchy.
            - The main action button goes in the \`.card-footer\`, on the right, and there is only one.
            - Do not force the card width or color with utilities (\`bg-*\`, \`w-*\`). Limit the width on the wrapper (\`max-w-md\`) or on the grid.
            - A photo avatar always has an \`alt\` with the name; an initials avatar uses at most two letters.
            - Do not use \`avatar-status\` alone to communicate state: always pair it with text.
            `,
            `
            - Não aninhe cartões. Dentro de um \`.card\`, separe blocos com divisores, \`.stack\` ou \`.card-muted\` só quando houver um grupo claro de informação secundária.
            - Um nível de superfície por área: um painel é um cartão, não um cartão dentro de outro cartão dentro da página.
            - Em grades, todos os cartões da linha têm o mesmo modificador. Só um \`card-highlight\` por grupo.
            - Cartão clicável tem um único \`.card-link\` e nenhum outro controle dentro.
            - O título do cartão usa um título real (\`h2\`, \`h3\`), na hierarquia certa da página.
            - Botão de ação principal fica no \`.card-footer\`, à direita, e é um só.
            - Não force largura nem cor do cartão com utilitários (\`bg-*\`, \`w-*\`). Limite a largura no wrapper (\`max-w-md\`) ou na grade.
            - Avatar de foto sempre tem \`alt\` com o nome; avatar de iniciais usa no máximo duas letras.
            - Não use \`avatar-status\` sozinho para comunicar estado: sempre combine com texto.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
