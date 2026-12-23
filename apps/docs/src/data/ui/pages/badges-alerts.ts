import { l } from '../../i18n';
import { statusSection, tooltipPlacementSection } from '../state-sections';
import type { UiDocPage } from '../types';

/** Badges, alerts, banners, toasts and tooltips: status that always comes with text. */
const page: UiDocPage = {
  slug: 'badges-alerts',
  group: 'components',
  order: 4,
  title: l('Badges and alerts', 'Selos e avisos'),
  description: l(
    'Status badges, alerts, banners, floating notifications and tips, where color always comes with text.',
    'Selos de status, alertas, banners, notificações flutuantes e dicas, com cor que sempre vem acompanhada de texto.',
  ),
  sections: [
    {
      id: 'badges',
      title: l('Badges', 'Selos'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`.badge\` marks the state of an item in a short word. Each color has a fixed meaning:

            | Class | Meaning | Example |
            | --- | --- | --- |
            | \`badge\` | Neutral, no state | Draft |
            | \`badge-brand\` | Brand highlight, no state | New |
            | \`badge-success\` | Went well | Paid |
            | \`badge-warning\` | Needs attention | Due today |
            | \`badge-danger\` | Problem or blocked | Overdue |
            | \`badge-info\` | Neutral information | Under review |
            `,
            `
            \`.badge\` marca o estado de um item numa palavra curta. A cor tem significado fixo:

            | Classe | Significado | Exemplo |
            | --- | --- | --- |
            | \`badge\` | Neutro, sem estado | Rascunho |
            | \`badge-brand\` | Destaque da marca, sem estado | Novo |
            | \`badge-success\` | Deu certo | Pago |
            | \`badge-warning\` | Precisa de atenção | Vence hoje |
            | \`badge-danger\` | Problema ou bloqueio | Atrasado |
            | \`badge-info\` | Informação neutra | Em análise |
            `,
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<span class="badge">Draft</span>
<span class="badge badge-brand">New</span>
<span class="badge badge-success">Paid</span>
<span class="badge badge-warning">Due today</span>
<span class="badge badge-danger">Overdue</span>
<span class="badge badge-info">Under review</span>`,
            `
<span class="badge">Rascunho</span>
<span class="badge badge-brand">Novo</span>
<span class="badge badge-success">Pago</span>
<span class="badge badge-warning">Vence hoje</span>
<span class="badge badge-danger">Atrasado</span>
<span class="badge badge-info">Em análise</span>`,
          ),
        },
      ],
    },
    {
      id: 'badge-shape',
      title: l('Shape, size and dot', 'Forma, tamanho e ponto'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`badge-solid` (solid fill) and `badge-outline` (outline only) change the weight; `badge-square` removes the full rounding; `badge-lg` makes it bigger. `badge-dot` adds a dot before the text, useful in tables. The dot is decorative: the text still says the state.',
            '`badge-solid` (preenchimento sólido) e `badge-outline` (só contorno) mudam o peso; `badge-square` tira o arredondamento completo; `badge-lg` deixa o selo maior. `badge-dot` acrescenta uma bolinha antes do texto, útil em tabelas. A bolinha é decorativa: o texto continua dizendo o estado.',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<span class="badge badge-solid">Pro</span>
<span class="badge badge-outline">Beta</span>
<span class="badge badge-square badge-info">v2.4</span>
<span class="badge badge-lg badge-success">Subscription active</span>
<span class="badge badge-success badge-dot">Active</span>
<span class="badge badge-warning badge-dot">Pending</span>
<span class="badge badge-danger badge-dot">Canceled</span>`,
            `
<span class="badge badge-solid">Pro</span>
<span class="badge badge-outline">Beta</span>
<span class="badge badge-square badge-info">v2.4</span>
<span class="badge badge-lg badge-success">Assinatura ativa</span>
<span class="badge badge-success badge-dot">Ativo</span>
<span class="badge badge-warning badge-dot">Pendente</span>
<span class="badge badge-danger badge-dot">Cancelado</span>`,
          ),
        },
      ],
    },
    {
      id: 'counter',
      title: l('Counter on an icon', 'Contador sobre ícone'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.indicator` wraps an icon and `.indicator-count` shows the number in the corner. The button holding the indicator needs an `aria-label` with the number spelled out, because the visual counter is not enough for screen readers.',
            '`.indicator` envolve um ícone e `.indicator-count` mostra a quantidade no canto. O botão que contém o indicador precisa de `aria-label` com o número por extenso, porque o contador visual não basta para leitores de tela.',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<button class="btn btn-ghost btn-icon" type="button" aria-label="Notifications, 3 unread">
  <span class="indicator">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>
    <span class="indicator-count" aria-hidden="true">3</span>
  </span>
</button>
<button class="btn btn-ghost btn-icon" type="button" aria-label="Messages, 12 unread">
  <span class="indicator">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
    <span class="indicator-count" aria-hidden="true">12</span>
  </span>
</button>`,
            `
<button class="btn btn-ghost btn-icon" type="button" aria-label="Notificações, 3 não lidas">
  <span class="indicator">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 20a2 2 0 0 0 4 0"/></svg>
    <span class="indicator-count" aria-hidden="true">3</span>
  </span>
</button>
<button class="btn btn-ghost btn-icon" type="button" aria-label="Mensagens, 12 não lidas">
  <span class="indicator">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>
    <span class="indicator-count" aria-hidden="true">12</span>
  </span>
</button>`,
          ),
        },
      ],
    },
    {
      id: 'alerts',
      title: l('Alerts', 'Alertas'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            \`.alert\` is a notice inside the page, tied to the context where it appears. The variants use the same colors as the badges: \`alert-info\`, \`alert-success\`, \`alert-warning\` and \`alert-danger\`. Without a variant, it is neutral.

            The icon is the first child of the alert. \`.alert-title\` is the main sentence and \`.alert-body\` the detail. Use \`role="alert"\` only for what must be read right away (an error, a failure); for informative notices, use \`role="status"\`.
            `,
            `
            \`.alert\` é um aviso dentro da página, ligado ao contexto onde aparece. As variantes seguem as mesmas cores dos selos: \`alert-info\`, \`alert-success\`, \`alert-warning\` e \`alert-danger\`. Sem variante, é neutro.

            O ícone é o primeiro filho do alerta. \`.alert-title\` é a frase principal e \`.alert-body\` o detalhe. Use \`role="alert"\` só para o que precisa ser lido na hora (erro, falha); para avisos informativos, \`role="status"\`.
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="stack max-w-2xl">
  <div class="alert alert-info" role="status">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>
    <div>
      <p class="alert-title">A new calendar view is available</p>
      <p class="alert-body">Refresh the page to use the weekly calendar.</p>
    </div>
  </div>
  <div class="alert alert-success" role="status">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>
    <div>
      <p class="alert-title">Invoice sent</p>
      <p class="alert-body">Boa Massa Bakery received the payment link by email.</p>
    </div>
  </div>
  <div class="alert alert-warning" role="status">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/></svg>
    <div>
      <p class="alert-title">Your plan ends in 3 days</p>
      <p class="alert-body">Renew by Friday to keep access to issuing receipts.</p>
    </div>
  </div>
  <div class="alert alert-danger" role="alert">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/></svg>
    <div>
      <p class="alert-title">We could not charge the card</p>
      <p class="alert-body">The bank declined the payment. Update the card details to keep your plan active.</p>
    </div>
  </div>
</div>`,
            `
<div class="stack max-w-2xl">
  <div class="alert alert-info" role="status">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>
    <div>
      <p class="alert-title">Nova versão da agenda disponível</p>
      <p class="alert-body">Atualize a página para usar o novo calendário semanal.</p>
    </div>
  </div>
  <div class="alert alert-success" role="status">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>
    <div>
      <p class="alert-title">Cobrança enviada</p>
      <p class="alert-body">O cliente Padaria Boa Massa recebeu o link de pagamento por e-mail.</p>
    </div>
  </div>
  <div class="alert alert-warning" role="status">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/></svg>
    <div>
      <p class="alert-title">Seu plano vence em 3 dias</p>
      <p class="alert-body">Renove até sexta-feira para não perder o acesso à emissão de notas.</p>
    </div>
  </div>
  <div class="alert alert-danger" role="alert">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/></svg>
    <div>
      <p class="alert-title">Não conseguimos cobrar o cartão</p>
      <p class="alert-body">O banco recusou a compra. Atualize os dados do cartão para manter o plano ativo.</p>
    </div>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'alert-actions',
      title: l('Alert with actions and a close button', 'Alerta com ações e botão de fechar'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.alert-actions` places up to two text actions under the message. To let people dismiss it, add a `.close` button with `data-dismiss`: `ui.js` removes the alert (or toast, banner) on click. The button takes an `aria-label`.\n\nOnly let people close notices that block nothing. An error that stops a submission stays until the problem is fixed.',
            '`.alert-actions` coloca até duas ações em texto sob a mensagem. Para permitir dispensar, acrescente um botão `.close` com `data-dismiss`: o `ui.js` remove o alerta (ou toast, banner) ao clicar. O botão leva `aria-label`.\n\nSó deixe a pessoa fechar avisos que não bloqueiam nada. Alerta de erro que impede o envio fica até o problema ser resolvido.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="max-w-2xl">
  <div class="alert alert-warning" role="status">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/></svg>
    <div>
      <p class="alert-title">4 invoices are due this week</p>
      <p class="alert-body">Send a reminder to your customers before the due date.</p>
      <div class="alert-actions">
        <button type="button">Send reminders</button>
        <a href="#">View invoices</a>
      </div>
    </div>
    <button class="close" type="button" data-dismiss aria-label="Dismiss notice">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>
  </div>
</div>`,
            `
<div class="max-w-2xl">
  <div class="alert alert-warning" role="status">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/></svg>
    <div>
      <p class="alert-title">4 cobranças vencem esta semana</p>
      <p class="alert-body">Envie um lembrete para os clientes antes do vencimento.</p>
      <div class="alert-actions">
        <button type="button">Enviar lembretes</button>
        <a href="#">Ver cobranças</a>
      </div>
    </div>
    <button class="close" type="button" data-dismiss aria-label="Dispensar aviso">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>
  </div>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'banner',
      title: l('Top banner', 'Banner no topo da página'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`.banner` is a full-width dark strip for site-wide notices: maintenance, a promotion, news. It sits before the `navbar`. Use at most one per page, with a single link action.',
            '`.banner` é uma faixa escura de largura total para avisos de todo o site: manutenção, promoção, novidade. Fica antes do `navbar`. Use no máximo um por página, com um só link como ação.',
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="banner" role="status">
  <span>Scheduled maintenance on Saturday, 10 to 11 pm. The system will be unavailable.</span>
  <a href="#">Learn more</a>
  <button class="close" type="button" data-dismiss aria-label="Close notice">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
  </button>
</div>`,
            `
<div class="banner" role="status">
  <span>Manutenção programada no sábado, das 22h às 23h. O sistema ficará indisponível.</span>
  <a href="#">Saiba mais</a>
  <button class="close" type="button" data-dismiss aria-label="Fechar aviso">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
  </button>
</div>`,
          ),
        },
      ],
    },
    {
      id: 'toasts',
      title: l('Floating notifications (toast)', 'Notificações flutuantes (toast)'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            A \`.toast\` confirms a quick action that already finished: "Invoice created", "Changes saved". It goes away on its own; do not use it for an error that needs action.

            Toasts live inside a \`.toast-region\`, a fixed area in the bottom-right corner of the screen. It takes \`aria-live="polite"\` so screen readers announce what arrives. Your application injects the toast into the region and removes it after a few seconds; with \`data-dismiss\` on the \`.close\` button, people can also close it sooner.

            The preview below shows the toast on its own, just to see the look. On your page, it sits inside the region:
            `,
            `
            Uma \`.toast\` confirma uma ação rápida que já terminou: "Cobrança criada", "Alterações salvas". Desaparece sozinho; não use para erro que exige ação.

            Os toasts ficam dentro de uma \`.toast-region\`, uma região fixa no canto inferior direito da tela. Ela leva \`aria-live="polite"\` para que leitores de tela anunciem cada novo toast. Sua aplicação injeta o toast na região e remove depois de alguns segundos; com \`data-dismiss\` no botão \`.close\` a pessoa também pode fechar antes.

            A prévia abaixo mostra o toast solto, só para ver o visual. Na sua página, ele fica dentro da região:
            `,
          ),
        },
        {
          kind: 'example',
          layout: 'block',
          html: l(
            `
<div class="max-w-sm">
  <div class="toast" role="status">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>
    <div>
      <p class="toast-title">Changes saved</p>
      <p class="toast-text">Your company details have been updated.</p>
    </div>
    <button class="close" type="button" data-dismiss aria-label="Close notification">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>
  </div>
</div>`,
            `
<div class="max-w-sm">
  <div class="toast" role="status">
    <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></svg>
    <div>
      <p class="toast-title">Alterações salvas</p>
      <p class="toast-text">Os dados da empresa foram atualizados.</p>
    </div>
    <button class="close" type="button" data-dismiss aria-label="Fechar notificação">
      <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>
  </div>
</div>`,
          ),
        },
        {
          kind: 'code',
          lang: 'html',
          title: l('Full structure on the page', 'Estrutura completa na página'),
          code: `<div class="toast-region" aria-live="polite">
  <div class="toast toast-inverse">
    <div>
      <p class="toast-title">Invoice created</p>
      <p class="toast-text">Sent to ana@boabakery.com.</p>
    </div>
    <button class="close" type="button" data-dismiss aria-label="Close notification">…</button>
  </div>
</div>`,
        },
        {
          kind: 'md',
          text: l(
            '`toast-inverse` uses a dark background, for quiet toasts that do not compete with the content. The icon is optional.',
            '`toast-inverse` usa fundo escuro, para toasts discretos que não competem com o conteúdo. O ícone é opcional.',
          ),
        },
      ],
    },
    {
      id: 'tooltip',
      title: l('Tooltip', 'Dica (tooltip)'),
      blocks: [
        {
          kind: 'md',
          text: l(
            '`data-tooltip="text"` shows a short tip on hover or focus, with CSS only. It appears above by default; `data-tooltip-pos="bottom"` places it below (use near the top of the screen).\n\nA tip complements and never replaces: an icon-only button still needs an `aria-label`. Do not put essential information or links inside tips; they do not show on touch screens.',
            '`data-tooltip="texto"` mostra uma dica curta ao passar o mouse ou focar o elemento, só com CSS. Por padrão aparece acima; `data-tooltip-pos="bottom"` coloca abaixo (use perto do topo da tela).\n\nA dica complementa, nunca substitui: botão só de ícone ainda precisa de `aria-label`. Não coloque informação essencial ou links dentro de dicas; elas não aparecem em telas de toque.',
          ),
        },
        {
          kind: 'example',
          html: l(
            `
<button class="btn btn-ghost btn-icon" type="button" data-tooltip="Copy payment link" aria-label="Copy payment link">
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>
</button>
<button class="btn btn-ghost btn-icon" type="button" data-tooltip="Delete invoice" data-tooltip-pos="bottom" aria-label="Delete invoice">
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>
</button>`,
            `
<button class="btn btn-ghost btn-icon" type="button" data-tooltip="Copiar link de pagamento" aria-label="Copiar link de pagamento">
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>
</button>
<button class="btn btn-ghost btn-icon" type="button" data-tooltip="Excluir cobrança" data-tooltip-pos="bottom" aria-label="Excluir cobrança">
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>
</button>`,
          ),
        },
      ],
    },
    statusSection,
    tooltipPlacementSection,
    {
      id: 'rules',
      title: l('Rules', 'Regras'),
      blocks: [
        {
          kind: 'md',
          text: l(
            `
            - Colors have one meaning only: green for success, amber for attention, red for an error or a block, blue for information. Do not use \`badge-success\` just because you like green.
            - Never communicate a state with color alone. The badge always has the word ("Overdue"), the alert always has an icon and a title.
            - A badge is one or two words. A long sentence becomes an \`.alert\`.
            - An alert explains the problem and the next step: "We could not charge the card. Update the details to keep your plan." Avoid "Error" and "Something went wrong" without detail.
            - Tone: direct, never blaming the person, no exclamation marks. "Changes saved", not "Success!!!".
            - \`role="alert"\` only for an error that must be read right away; everything else uses \`role="status"\`.
            - The \`.close\` button always has an \`aria-label\` and \`data-dismiss\`. Do not let people close a critical alert.
            - A toast confirms a finished action; it does not ask for a decision. If the notice has decision buttons, use an alert or a modal.
            - One banner per page. Several notices at once become a list of alerts, ordered by importance.
            - A tooltip only repeats or complements what the element already says. Never hide essential information in one.
            `,
            `
            - Cores têm um só significado: verde para sucesso, amarelo para atenção, vermelho para erro ou bloqueio, azul para informação. Não use \`badge-success\` só porque você gosta do verde.
            - Nunca comunique estado só com cor. O selo tem sempre a palavra ("Atrasado"), o alerta tem ícone e título.
            - Selo é uma ou duas palavras. Frase longa vira \`.alert\`.
            - Alerta explica o problema e o próximo passo: "Não conseguimos cobrar o cartão. Atualize os dados para manter o plano." Evite "Erro" e "Algo deu errado" sem detalhe.
            - Tom das mensagens: direto, sem culpar a pessoa e sem exclamações. "Alterações salvas", não "Sucesso!!!".
            - \`role="alert"\` só para erro que precisa ser lido na hora; o resto usa \`role="status"\`.
            - Botão \`.close\` sempre com \`aria-label\` e \`data-dismiss\`. Não permita fechar aviso crítico.
            - Toast para confirmar ação concluída, não para pedir decisão. Se há botões de decisão, use alerta ou modal.
            - Um banner por página. Vários avisos ao mesmo tempo viram uma lista de alertas, na ordem de importância.
            - Tooltip só repete ou complementa o que o elemento já diz. Nunca esconda informação essencial nele.
            `,
          ),
        },
      ],
    },
  ],
};

export default page;
