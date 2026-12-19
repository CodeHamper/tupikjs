import { attr, l, na } from './helpers.mjs';

const doc = 'badges-alerts';

export default [
  {
    id: 'badge', doc, base: ['.badge'],
    variants: ['badge-brand', 'badge-success', 'badge-warning', 'badge-danger', 'badge-info'],
    modifiers: ['badge-solid', 'badge-outline', 'badge-square', 'badge-dot'], sizes: ['badge-lg'],
    name: l('Badge', 'Selo'),
    description: l('A short status or category label. The variant sets the meaning, the modifiers the weight and shape.', 'Um rótulo curto de status ou categoria. A variante define o significado, os modificadores o peso e a forma.'),
    a11y: na(
      'Not applicable as a role: a badge is plain text. Because color is not read aloud, the word itself must carry the state ("Overdue").',
      'Não se aplica como papel: o selo é texto simples. Como a cor não é lida em voz alta, a própria palavra precisa dizer o estado ("Atrasado").',
    ),
    do: [l('Keep it to one or two words.', 'Mantenha em uma ou duas palavras.')],
    dont: [l('Do not pick a color for its look: green is success, amber attention, red an error, blue information.', 'Não escolha a cor pela aparência: verde é sucesso, amarelo atenção, vermelho erro, azul informação.')],
  },
  {
    id: 'indicator', doc, base: ['.indicator'], parts: ['indicator-count'],
    name: l('Indicator', 'Contador'),
    description: l('A count placed over the corner of an icon or an avatar.', 'Um número sobre o canto de um ícone ou de um avatar.'),
    a11y: [
      l('The number alone has no context: put the full text in the control name, for example `aria-label="Notifications, 3 unread"`.', 'O número sozinho não tem contexto: coloque o texto completo no nome do controle, por exemplo `aria-label="Notificações, 3 não lidas"`.'),
    ],
    do: [l('Cap large numbers ("99+").', 'Limite números grandes ("99+").')],
    dont: [l('Do not use it for text; a word is a `.badge`.', 'Não use para texto; uma palavra é um `.badge`.')],
  },
  {
    id: 'alert', doc, base: ['.alert'], variants: ['alert-info', 'alert-success', 'alert-warning', 'alert-danger'],
    parts: ['alert-title', 'alert-body', 'alert-actions'],
    name: l('Alert', 'Alerta'),
    description: l('An inline notice with an optional icon as the first `<svg>` child, a title, a body and actions.', 'Um aviso em linha com ícone opcional como primeiro filho `<svg>`, título, corpo e ações.'),
    attributes: [attr('data-dismiss', '.close', 'With `ui.js`, a click removes the closest `.alert`, `.toast`, `.banner` or `[data-dismissible]`.', 'Com o `ui.js`, o clique remove o `.alert`, `.toast`, `.banner` ou `[data-dismissible]` mais próximo.')],
    script: true,
    a11y: [
      l('The class adds no role. Use `role="alert"` only for an error that must be read right away and `role="status"` for the rest.', 'A classe não acrescenta papel. Use `role="alert"` só para erro que precisa ser lido na hora e `role="status"` para o resto.'),
      l('The meaning never depends on color alone: keep the icon and the title.', 'O significado nunca depende só da cor: mantenha o ícone e o título.'),
      l('Dismissing needs `ui.js`: the `.close` button takes `data-dismiss` and an `aria-label`.', 'Dispensar precisa do `ui.js`: o botão `.close` leva `data-dismiss` e `aria-label`.'),
    ],
    do: [l('Explain the problem and the next step.', 'Explique o problema e o próximo passo.')],
    dont: [l('Do not let people dismiss a critical alert.', 'Não permita dispensar um alerta crítico.')],
  },
  {
    id: 'banner', doc, base: ['.banner'],
    name: l('Banner', 'Faixa de aviso'),
    description: l('A full-width notice at the top of the page.', 'Um aviso de largura total no topo da página.'),
    a11y: na(
      'Not applicable as a role by default: it is page content read in order. Add `role="status"` only when it is inserted after the page loads.',
      'Não se aplica como papel por padrão: é conteúdo da página lido na ordem. Acrescente `role="status"` só quando ela é inserida depois do carregamento.',
    ),
    do: [l('Keep it to one sentence and one link.', 'Mantenha em uma frase e um link.')],
    dont: [l('Do not show more than one banner per page.', 'Não mostre mais de uma faixa por página.')],
  },
  {
    id: 'close', doc, base: ['.close'],
    name: l('Close button', 'Botão de fechar'),
    description: l('The small icon button that closes an alert, a modal or a toast.', 'O botão pequeno de ícone que fecha um alerta, um modal ou um toast.'),
    a11y: [
      l('It has no text, so it always needs an `aria-label` ("Close").', 'Não tem texto, então sempre precisa de `aria-label` ("Fechar").'),
      l('Use a `<button type="button">` so it is focusable and does not submit a form.', 'Use `<button type="button">` para ser focável e não enviar formulário.'),
    ],
    do: [l('Pair it with `data-dismiss` (alert, toast, banner) or `data-close` (modal).', 'Combine com `data-dismiss` (alerta, toast, faixa) ou `data-close` (modal).')],
    dont: [l('Do not use it as a generic icon button; that is `btn btn-icon`.', 'Não use como botão de ícone genérico; isso é `btn btn-icon`.')],
  },
  {
    id: 'toast', doc, base: ['.toast'], variants: ['toast-success', 'toast-danger', 'toast-warning', 'toast-info', 'toast-neutral', 'toast-inverse'],
    parts: ['toast-region', 'toast-title', 'toast-text'],
    name: l('Toast', 'Toast'),
    description: l(
      'A floating notification inside a `.toast-region`. With `ui.js`, dispatching `tk:toast` on `document` with `{ message, tone, timeoutMs }` creates the region and the toast.',
      'Uma notificação flutuante dentro de uma `.toast-region`. Com o `ui.js`, disparar `tk:toast` no `document` com `{ message, tone, timeoutMs }` cria a região e o toast.',
    ),
    attributes: [
      attr('data-toast-region', '.toast-region', 'Marks the region `ui.js` appends toasts to; it is created when missing.', 'Marca a região onde o `ui.js` insere os toasts; ela é criada se faltar.'),
      attr('aria-live="polite"', '.toast-region', 'Makes screen readers announce each new toast; `ui.js` sets it when absent.', 'Faz o leitor de tela anunciar cada toast novo; o `ui.js` coloca se faltar.'),
      attr('data-tone', '.toast', 'The tone `ui.js` records on a toast it creates.', 'O tom que o `ui.js` registra no toast que ele cria.'),
    ],
    script: true,
    a11y: [
      l('The region is an `aria-live="polite"` area; toasts carry no `role="status"`, so the announcement is not repeated.', 'A região é uma área `aria-live="polite"`; os toasts não levam `role="status"`, para o anúncio não repetir.'),
      l('A toast created by `tk:toast` closes after 5000 ms by default and the timer pauses while the pointer or the focus is on it; `timeoutMs: 0` keeps it open.', 'O toast criado por `tk:toast` fecha depois de 5000 ms por padrão e o tempo pausa enquanto o ponteiro ou o foco está nele; `timeoutMs: 0` o mantém aberto.'),
      l('Its close button gets an `aria-label`: in English when the page `lang` starts with `en`, in Portuguese otherwise.', 'O botão de fechar ganha `aria-label`: em inglês quando o `lang` da página começa com `en`, em português nos outros casos.'),
    ],
    do: [l('Use it to confirm an action that already finished.', 'Use para confirmar uma ação que já terminou.')],
    dont: [l('Do not ask for a decision in a toast; use an alert or a modal.', 'Não peça decisão num toast; use um alerta ou um modal.')],
  },
  {
    id: 'tooltip', doc, base: ['[data-tooltip]'],
    name: l('Tooltip', 'Dica'),
    description: l('A text hint shown on hover and on keyboard focus, drawn in CSS: the text is the value of `data-tooltip`. `ui.js` only adds dismissing it with Escape.', 'Uma dica de texto mostrada no hover e no foco do teclado, desenhada em CSS: o texto é o valor de `data-tooltip`. O `ui.js` só acrescenta dispensar com Esc.'),
    attributes: [
      attr('data-tooltip-pos="bottom"', '[data-tooltip]', 'Where the hint shows: `bottom`, `left` or `right` instead of above the element.', 'Onde a dica aparece: `bottom`, `left` ou `right` em vez de acima do elemento.'),
      attr('data-tooltip-hidden', '[data-tooltip]', 'Set by `ui.js` when Escape dismisses the hint; removed when the pointer or the focus leaves the element.', 'Colocado pelo `ui.js` quando o Esc dispensa a dica; sai quando o ponteiro ou o foco deixa o elemento.'),
    ],
    script: true,
    a11y: [
      l('With `ui.js`, Escape hides the hint without moving the pointer or the focus, and it comes back on the next hover or focus.', 'Com o `ui.js`, o Esc esconde a dica sem mover o ponteiro nem o foco, e ela volta no próximo hover ou foco.'),
      l('The hint is generated content, which assistive technology does not reliably read: the element still needs its own name (text or `aria-label`).', 'A dica é conteúdo gerado, que a tecnologia assistiva não lê de forma confiável: o elemento ainda precisa do seu próprio nome (texto ou `aria-label`).'),
      l('It appears on `:hover` and `:focus-visible`, so put it on a focusable element.', 'Aparece em `:hover` e `:focus-visible`, então coloque num elemento focável.'),
    ],
    do: [l('Use it to repeat or complement what the element already says.', 'Use para repetir ou complementar o que o elemento já diz.')],
    dont: [l('Do not put essential information in a tooltip.', 'Não coloque informação essencial numa dica.')],
  },
  {
    id: 'status', doc, base: ['.status'], modifiers: ['status-pulse'],
    name: l('Status', 'Estado'),
    description: l('A colored dot before a short text, for the live state of something: a service, a person, a running task. `status-pulse` makes the dot pulse while the thing is in progress.', 'Um ponto colorido antes de um texto curto, para o estado ao vivo de alguma coisa: um serviço, uma pessoa, uma tarefa em execução. `status-pulse` faz o ponto pulsar enquanto a coisa está em andamento.'),
    attributes: [attr('data-status="success"', '.status', 'The tone of the dot: `success`, `warning`, `danger`, `info` or `brand`. Without it the dot is neutral.', 'O tom do ponto: `success`, `warning`, `danger`, `info` ou `brand`. Sem ele o ponto é neutro.')],
    a11y: [
      l('The text carries the meaning; the dot is decoration and is not read.', 'O texto carrega o sentido; o ponto é decoração e não é lido.'),
      l('For a state that changes while the page is open, put `role="status"` on it so the new text is announced.', 'Para um estado que muda com a página aberta, coloque `role="status"` nele para o texto novo ser anunciado.'),
      l('Under `prefers-reduced-motion` the pulse becomes a still ring.', 'Com `prefers-reduced-motion` o pulso vira um anel parado.'),
    ],
    do: [l('Write the state in one or two words next to the dot.', 'Escreva o estado em uma ou duas palavras ao lado do ponto.')],
    dont: [l('Do not show a dot alone; color is not enough to tell the states apart.', 'Não mostre o ponto sozinho; a cor não basta para diferenciar os estados.')],
  },
];
