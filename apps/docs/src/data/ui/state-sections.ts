import { l } from '../i18n';
import type { Lang } from './snippets';
import type { UiSection } from './types';

/**
 * Seções que documentam estados e pequenos componentes somados a páginas que já existiam (estado ao vivo, posições
 * da dica, progresso sem valor, etapas em coluna, itens indisponíveis, valor conferido, contador, diferença e copiar).
 * Ficam fora de pages/ porque o índice registra cada arquivo de lá como uma página; cada página importa a sua.
 */

const t = (lang: Lang, en: string, pt: string): string => (lang === 'en' ? en : pt);
const both = (render: (lang: Lang) => string) => l(render('en'), render('pt'));

/** badges-alerts: ponto de estado ao vivo. */
export const statusSection: UiSection = {
  id: 'status',
  title: l('Live status', 'Estado ao vivo'),
  blocks: [
    {
      kind: 'md',
      text: l(
        '`.status` is a colored dot before a short text, for the state of something that is live: a service, a person, a task. `data-status` sets the tone (`success`, `warning`, `danger`, `info`, `brand`; without it the dot is neutral) and `status-pulse` makes the dot pulse while the thing is in progress.\n\nA badge labels a record ("Paid"); a status says how something is right now. The text carries the meaning, so never show the dot alone. For a state that changes with the page open, add `role="status"`.',
        '`.status` é um ponto colorido antes de um texto curto, para o estado de algo que está ao vivo: um serviço, uma pessoa, uma tarefa. `data-status` define o tom (`success`, `warning`, `danger`, `info`, `brand`; sem ele o ponto é neutro) e `status-pulse` faz o ponto pulsar enquanto a coisa está em andamento.\n\nUm selo rotula um registro ("Pago"); um estado diz como algo está agora. O texto carrega o sentido, então nunca mostre o ponto sozinho. Para um estado que muda com a página aberta, acrescente `role="status"`.',
      ),
    },
    {
      kind: 'example',
      html: both(
        (lang) => `
<span class="status" data-status="success">${t(lang, 'Operational', 'Operando')}</span>
<span class="status status-pulse" data-status="brand" role="status">${t(lang, 'Importing 148 invoices', 'Importando 148 cobranças')}</span>
<span class="status" data-status="warning">${t(lang, 'Slow answers', 'Respostas lentas')}</span>
<span class="status" data-status="danger">${t(lang, 'Offline', 'Fora do ar')}</span>
<span class="status" data-status="info">${t(lang, 'Maintenance at 22:00', 'Manutenção às 22h')}</span>
<span class="status">${t(lang, 'Paused', 'Pausado')}</span>`,
      ),
    },
  ],
};

/** badges-alerts: posições da dica e Esc. */
export const tooltipPlacementSection: UiSection = {
  id: 'tooltip-placement',
  title: l('Tooltip sides and Escape', 'Lados da dica e Esc'),
  blocks: [
    {
      kind: 'md',
      text: l(
        '`data-tooltip-pos` also takes `left` and `right`, for an element at the edge of a toolbar or of the screen.\n\nWith `ui.js` loaded, **Escape hides the visible tip** without moving the pointer or the focus, and it comes back on the next hover or focus. This lets people see what the tip was covering.',
        '`data-tooltip-pos` aceita também `left` e `right`, para um elemento na ponta de uma barra ou da tela.\n\nCom o `ui.js` carregado, **o Esc esconde a dica visível** sem mover o ponteiro nem o foco, e ela volta no próximo hover ou foco. Assim a pessoa consegue ver o que a dica estava cobrindo.',
      ),
    },
    {
      kind: 'example',
      html: both(
        (lang) => `
<button class="btn btn-sm" type="button" data-tooltip="${t(lang, 'Shown on the right', 'Aparece à direita')}" data-tooltip-pos="right">${t(lang, 'Right', 'Direita')}</button>
<button class="btn btn-sm" type="button" data-tooltip="${t(lang, 'Shown above', 'Aparece acima')}">${t(lang, 'Top', 'Acima')}</button>
<button class="btn btn-sm" type="button" data-tooltip="${t(lang, 'Shown below', 'Aparece abaixo')}" data-tooltip-pos="bottom">${t(lang, 'Bottom', 'Abaixo')}</button>
<button class="btn btn-sm" type="button" data-tooltip="${t(lang, 'Shown on the left', 'Aparece à esquerda')}" data-tooltip-pos="left">${t(lang, 'Left', 'Esquerda')}</button>`,
      ),
    },
  ],
};

/** data-display: tamanhos e progresso sem valor conhecido. */
export const progressIndeterminateSection: UiSection = {
  id: 'progress-indeterminate',
  title: l('Progress sizes and unknown amounts', 'Tamanhos do progresso e quantidade desconhecida'),
  blocks: [
    {
      kind: 'md',
      text: l(
        '`progress-sm` and `progress-lg` change the thickness of the bar. `progress-indeterminate` is for a wait with no known amount: a segment travels along the track. Write `role="progressbar"` with a name and **no** `aria-valuenow`; the missing value is what says the amount is unknown.\n\nAs soon as the amount is known, remove the class and set `--value` and `aria-valuenow`. Under `prefers-reduced-motion` the indeterminate bar stays still, as a dimmed full bar.',
        '`progress-sm` e `progress-lg` mudam a espessura da barra. `progress-indeterminate` é para uma espera sem quantidade conhecida: um trecho percorre a trilha. Escreva `role="progressbar"` com um nome e **sem** `aria-valuenow`; a falta do valor é o que diz que a quantidade é desconhecida.\n\nAssim que a quantidade for conhecida, tire a classe e defina `--value` e `aria-valuenow`. Com `prefers-reduced-motion` a barra indeterminada fica parada, como uma barra cheia esmaecida.',
      ),
    },
    {
      kind: 'example',
      layout: 'block',
      html: both(
        (lang) => `
<div class="stack max-w-md">
  <div class="progress progress-sm" role="progressbar" aria-label="${t(lang, 'Profile filled in', 'Perfil preenchido')}" aria-valuenow="40" aria-valuemin="0" aria-valuemax="100" style="--value: 40%"></div>
  <div class="progress" role="progressbar" aria-label="${t(lang, 'Invoices sent', 'Cobranças enviadas')}" aria-valuenow="62" aria-valuemin="0" aria-valuemax="100" style="--value: 62%"></div>
  <div class="progress progress-lg" role="progressbar" aria-label="${t(lang, 'Storage used', 'Espaço usado')}" aria-valuenow="81" aria-valuemin="0" aria-valuemax="100" style="--value: 81%"></div>
  <div class="progress progress-indeterminate" role="progressbar" aria-label="${t(lang, 'Importing the bank statement', 'Importando o extrato do banco')}"></div>
</div>`,
      ),
    },
  ],
};

/** navigation: etapas em coluna e aria-current="step". */
export const stepsVerticalSection: UiSection = {
  id: 'steps-vertical',
  title: l('Vertical steps', 'Etapas em coluna'),
  blocks: [
    {
      kind: 'md',
      text: l(
        '`steps-vertical` stacks the steps with the line on the left. Use it on narrow screens, in a side column, or when a flow has more steps than fit in a row.\n\n`aria-current="step"` on the item in progress is enough: the same attribute is announced and draws the step, so `data-state="current"` is not needed with it. Finished steps keep `data-state="done"`.',
        '`steps-vertical` empilha as etapas com a linha à esquerda. Use em telas estreitas, numa coluna lateral, ou quando o fluxo tem mais etapas do que cabem numa linha.\n\n`aria-current="step"` no item em andamento basta: o mesmo atributo é anunciado e desenha a etapa, então `data-state="current"` não é necessário junto. Etapas concluídas mantêm `data-state="done"`.',
      ),
    },
    {
      kind: 'example',
      layout: 'block',
      html: both(
        (lang) => `
<ol class="steps steps-vertical max-w-sm">
  <li class="step" data-state="done"><strong>${t(lang, 'Account', 'Conta')}</strong>${t(lang, 'Email confirmed', 'E-mail confirmado')}</li>
  <li class="step" aria-current="step"><strong>${t(lang, 'Company', 'Empresa')}</strong>${t(lang, 'Tax data and address', 'Dados fiscais e endereço')}</li>
  <li class="step"><strong>${t(lang, 'Bank', 'Banco')}</strong>${t(lang, 'Connect an account', 'Conectar uma conta')}</li>
  <li class="step"><strong>${t(lang, 'First invoice', 'Primeira cobrança')}</strong>${t(lang, 'Send it to a customer', 'Enviar a um cliente')}</li>
</ol>`,
      ),
    },
  ],
};

/** navigation: itens indisponíveis no botão de menu. */
export const menuDisabledSection: UiSection = {
  id: 'menu-disabled',
  title: l('Unavailable menu items', 'Itens indisponíveis no menu'),
  blocks: [
    {
      kind: 'md',
      text: l(
        'An action that cannot be used right now stays in the menu with `aria-disabled="true"`: it is dimmed, the arrow keys skip it and a click does nothing. Keeping it visible tells people the action exists. The same attribute dims a `role="option"` of a combobox and a `.menu-item`.',
        'Uma ação que não pode ser usada agora continua no menu com `aria-disabled="true"`: fica esmaecida, as setas a pulam e o clique não faz nada. Mantê-la visível diz à pessoa que a ação existe. O mesmo atributo esmaece um `role="option"` de um combobox e um `.menu-item`.',
      ),
    },
    {
      kind: 'example',
      frame: 'iframe',
      height: 220,
      html: both(
        (lang) => `
<div class="p-6">
  <div data-menu>
    <button class="btn" type="button" data-menu-button aria-expanded="true">${t(lang, 'Invoice actions', 'Ações da cobrança')}</button>
    <div role="menu" aria-label="${t(lang, 'Invoice actions', 'Ações da cobrança')}">
      <button type="button" role="menuitem">${t(lang, 'Duplicate', 'Duplicar')}</button>
      <button type="button" role="menuitem">${t(lang, 'Send reminder', 'Enviar lembrete')}</button>
      <button type="button" role="menuitem" aria-disabled="true">${t(lang, 'Refund (not paid yet)', 'Estornar (ainda não paga)')}</button>
    </div>
  </div>
</div>`,
      ),
    },
  ],
};

/** forms: valor conferido e contador de caracteres. */
export const fieldFeedbackSection: UiSection = {
  id: 'field-feedback',
  title: l('Accepted values and character count', 'Valor aceito e contagem de caracteres'),
  blocks: [
    {
      kind: 'md',
      text: l(
        `
        **Accepted value.** When a value was checked and accepted (an address that is free, a code that matched), set \`data-valid="true"\` on the control and say it in a \`.field-success\` message linked by \`aria-describedby\`. Use it only where the check tells people something they could not know; a filled field does not need a green border.

        **Character count.** \`.field-count\` with \`data-count-for="<id>"\` shows the length of that control, written by \`ui.js\`. The limit comes from the \`maxlength\` of the control, or from \`data-max\` on the counter for a limit that warns without blocking typing. From 90% of the limit the counter takes \`data-state="near"\`, and above it \`data-state="over"\`. Link the counter with \`aria-describedby\`: it is read when the field receives focus, not at every key.
        `,
        `
        **Valor aceito.** Quando um valor foi conferido e aceito (um endereço que está livre, um código que bateu), coloque \`data-valid="true"\` no controle e diga isso numa mensagem \`.field-success\` ligada por \`aria-describedby\`. Use só onde a conferência conta à pessoa algo que ela não tinha como saber; campo preenchido não precisa de borda verde.

        **Contagem de caracteres.** \`.field-count\` com \`data-count-for="<id>"\` mostra o tamanho do texto daquele controle, escrito pelo \`ui.js\`. O limite vem do \`maxlength\` do controle, ou de \`data-max\` no contador para um limite que avisa sem impedir a digitação. A partir de 90% do limite o contador ganha \`data-state="near"\`, e acima dele \`data-state="over"\`. Ligue o contador com \`aria-describedby\`: ele é lido quando o campo recebe o foco, não a cada tecla.
        `,
      ),
    },
    {
      kind: 'example',
      layout: 'block',
      html: both(
        (lang) => `
<div class="stack max-w-md">
  <div class="field">
    <label class="label" for="feedback-address">${t(lang, 'Page address', 'Endereço da página')}</label>
    <div class="input-group">
      <span class="input-addon">contaboa.app/</span>
      <input class="input" id="feedback-address" value="${t(lang, 'star-bakery', 'padaria-estrela')}" data-valid="true" aria-describedby="feedback-address-ok">
    </div>
    <span id="feedback-address-ok" class="field-success">${t(lang, 'This address is available.', 'Este endereço está disponível.')}</span>
  </div>
  <div class="field">
    <label class="label" for="feedback-note">${t(lang, 'Note on the invoice', 'Observação na cobrança')}</label>
    <textarea class="textarea" id="feedback-note" aria-describedby="feedback-note-count">${t(lang, 'Payment by bank transfer until the 10th. After that date, a 2% fee applies to the amount.', 'Pagamento por Pix até o dia 10. Depois dessa data, há multa de 2% sobre o valor da cobrança.')}</textarea>
    <span id="feedback-note-count" class="field-count" data-count-for="feedback-note" data-max="100"></span>
  </div>
</div>`,
      ),
    },
  ],
};

/** content: diferença entre versões. */
export const diffSection: UiSection = {
  id: 'diff',
  title: l('Diff', 'Diferença entre versões'),
  blocks: [
    {
      kind: 'md',
      text: l(
        '`.diff` shows what changed between two versions of a text or of a piece of code, one `.diff-line` per line. `data-diff` says the kind of line: `add`, `del` or `hunk` (the position header); a line without it is context.\n\nWrite added lines as `<ins>` and removed ones as `<del>`, so the meaning is in the HTML and not only in the color. The plus and minus signs are drawn from `data-diff`: do not type them, and copied text comes without them. A long line scrolls inside the block, so give it a name and `tabindex="0"`. Inside a `.code-block`, the header names the file.',
        '`.diff` mostra o que mudou entre duas versões de um texto ou de um trecho de código, uma `.diff-line` por linha. `data-diff` diz o tipo da linha: `add`, `del` ou `hunk` (o cabeçalho de posição); linha sem ele é contexto.\n\nEscreva as linhas adicionadas como `<ins>` e as removidas como `<del>`, para o sentido estar no HTML e não só na cor. Os sinais de mais e menos são desenhados a partir do `data-diff`: não digite, e o texto copiado sai sem eles. Linha longa rola dentro do bloco, então dê um nome e `tabindex="0"`. Dentro de um `.code-block`, o cabeçalho diz o arquivo.',
      ),
    },
    {
      kind: 'example',
      layout: 'block',
      html: both(
        (lang) => `
<div class="code-block max-w-2xl">
  <div class="code-block-header"><span>${t(lang, 'reminder.txt', 'lembrete.txt')}</span><span>+1 −1</span></div>
  <div class="diff" role="group" aria-label="${t(lang, 'Changes to reminder.txt', 'Mudanças em lembrete.txt')}" tabindex="0">
    <div class="diff-line" data-diff="hunk">@@ -1,3 +1,3 @@</div>
    <div class="diff-line">${t(lang, 'Hello, {{customer}}.', 'Olá, {{cliente}}.')}</div>
    <del class="diff-line" data-diff="del">${t(lang, 'Your invoice is late.', 'Sua cobrança está atrasada.')}</del>
    <ins class="diff-line" data-diff="add">${t(lang, 'Your invoice was due on {{due_date}}. Can we help?', 'Sua cobrança venceu em {{vencimento}}. Podemos ajudar?')}</ins>
    <div class="diff-line">${t(lang, 'Thank you, Contaboa team', 'Obrigado, equipe Contaboa')}</div>
  </div>
</div>`,
      ),
    },
  ],
};

/** content: botão de copiar. */
export const copySection: UiSection = {
  id: 'copy',
  title: l('Copy button', 'Botão de copiar'),
  blocks: [
    {
      kind: 'md',
      text: l(
        `
        Any button copies text with \`ui.js\`: \`data-copy="<selector>"\` copies the text (or the value, for a field) of the element the selector finds, and \`data-copy-text="…"\` copies a fixed text.

        After a copy the button takes \`data-copied\` for two seconds and turns to the success color. A text-only button shows the confirmation in place of its text; a button with an icon keeps its content. The confirmation ("Copied", or the text of \`data-copied-label\`) is also announced through a visually hidden \`role="status"\` region, and a \`tk:copy\` event with \`{ text }\` bubbles from the button. In the header of a \`.code-block\` the button takes the quiet look of the header.
        `,
        `
        Qualquer botão copia texto com o \`ui.js\`: \`data-copy="<seletor>"\` copia o texto (ou o valor, num campo) do elemento que o seletor encontra, e \`data-copy-text="…"\` copia um texto fixo.

        Depois de copiar, o botão ganha \`data-copied\` por dois segundos e fica na cor de sucesso. Um botão só de texto mostra a confirmação no lugar do texto; um botão com ícone mantém o conteúdo. A confirmação ("Copiado", ou o texto de \`data-copied-label\`) também é anunciada por uma região \`role="status"\` escondida da tela, e um evento \`tk:copy\` com \`{ text }\` borbulha a partir do botão. No cabeçalho de um \`.code-block\` o botão ganha a aparência discreta do cabeçalho.
        `,
      ),
    },
    {
      kind: 'example',
      layout: 'block',
      html: both(
        (lang) => `
<div class="stack max-w-2xl">
  <div class="code-block">
    <div class="code-block-header">
      <span>${t(lang, 'terminal', 'terminal')}</span>
      <button type="button" data-copy="#copy-install">${t(lang, 'Copy', 'Copiar')}</button>
    </div>
    <pre id="copy-install" tabindex="0"><code>npm install @tupik/ui</code></pre>
  </div>
  <div class="input-group">
    <input class="input" id="copy-link" readonly value="https://contaboa.app/pay/8f3k2" aria-label="${t(lang, 'Payment link', 'Link de pagamento')}">
    <button class="btn" type="button" data-copy="#copy-link" data-copied-label="${t(lang, 'Link copied', 'Link copiado')}">${t(lang, 'Copy link', 'Copiar link')}</button>
  </div>
</div>`,
      ),
    },
  ],
};

/** content: acordeão exclusivo e animado. */
export const accordionExclusiveSection: UiSection = {
  id: 'accordion-exclusive',
  title: l('One item open at a time', 'Um item aberto por vez'),
  blocks: [
    {
      kind: 'md',
      text: l(
        'Give the `<details>` of a group the same `name` and the browser closes the open one when another opens, with no script. Where the browser can animate a height up to its natural size, the item opens and closes with a short transition; elsewhere it just appears, and under `prefers-reduced-motion` there is no transition.',
        'Dê aos `<details>` de um grupo o mesmo `name` e o navegador fecha o que está aberto quando outro abre, sem script. Onde o navegador sabe animar uma altura até o tamanho natural, o item abre e fecha com uma transição curta; nos demais ele só aparece, e com `prefers-reduced-motion` não há transição.',
      ),
    },
    {
      kind: 'example',
      layout: 'block',
      html: both(
        (lang) => `
<div class="accordion max-w-2xl">
  <details name="billing-faq" open>
    <summary>${t(lang, 'Can I cancel at any time?', 'Posso cancelar quando quiser?')}</summary>
    <div class="accordion-body">${t(lang, 'Yes. The plan stays active until the end of the period already paid.', 'Sim. O plano continua ativo até o fim do período já pago.')}</div>
  </details>
  <details name="billing-faq">
    <summary>${t(lang, 'Which payment methods do you accept?', 'Quais formas de pagamento vocês aceitam?')}</summary>
    <div class="accordion-body">${t(lang, 'Credit card and bank transfer, monthly or yearly.', 'Cartão de crédito, Pix e boleto, por mês ou por ano.')}</div>
  </details>
  <details name="billing-faq">
    <summary>${t(lang, 'Do I get an invoice?', 'Recebo nota fiscal?')}</summary>
    <div class="accordion-body">${t(lang, 'Yes, by email on the day the payment is confirmed.', 'Sim, por e-mail no dia em que o pagamento é confirmado.')}</div>
  </details>
</div>`,
      ),
    },
  ],
};
