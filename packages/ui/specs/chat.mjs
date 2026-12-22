import { attr, l } from './helpers.mjs';

const doc = 'chat';

export default [
  {
    id: 'chat', doc, base: ['.chat'], variants: ['chat-bubbles'], modifiers: ['chat-compact'],
    parts: ['message', 'message-body', 'message-meta', 'message-content', 'message-actions'],
    name: l('Chat thread and message', 'Conversa e mensagem'),
    description: l(
      'A conversation between a person and an assistant: `.chat` is the list and each `.message` says who wrote it with `data-role`. The person sits on the right in a bubble, the assistant uses the full width, and a system notice is centered. `chat-bubbles` gives the assistant a bubble too and `chat-compact` tightens the list for a side panel.',
      'Uma conversa entre uma pessoa e um assistente: `.chat` é a lista e cada `.message` diz quem escreveu com `data-role`. A pessoa fica à direita num balão, o assistente usa a largura inteira, e um aviso do sistema fica centrado. `chat-bubbles` dá balão também ao assistente e `chat-compact` aperta a lista para um painel lateral.',
    ),
    attributes: [
      attr('data-role="user"', '.message', 'Who wrote the message: `user`, `assistant` or `system`. It sets the side and the bubble.', 'Quem escreveu a mensagem: `user`, `assistant` ou `system`. Define o lado e o balão.'),
      attr('aria-busy="true"', '.message', 'The answer is still arriving: a caret is drawn at the end of the last block of `.message-content`.', 'A resposta ainda está chegando: um cursor é desenhado no fim do último bloco de `.message-content`.'),
      attr('data-state="error"', '.message', 'The message failed: its content takes the danger tone.', 'A mensagem falhou: o conteúdo ganha o tom de erro.'),
      attr('aria-pressed="true"', '.message-actions .btn', 'A chosen feedback action (useful, not useful) stays highlighted.', 'Uma ação de avaliação escolhida (útil, não útil) fica em destaque.'),
    ],
    a11y: [
      l('Put the list in a wrapper with `role="log"` and an `aria-label` (`<div role="log" aria-label="…"><ol class="chat">`): new messages are announced in order without moving the focus. On the `<ol>` itself, `role="log"` replaces the list role and leaves the items without a list.', 'Coloque a lista num invólucro com `role="log"` e um `aria-label` (`<div role="log" aria-label="…"><ol class="chat">`): mensagens novas são anunciadas em ordem sem mover o foco. No próprio `<ol>`, o `role="log"` substitui o papel de lista e deixa os itens sem lista.'),
      l('Say who wrote each message in text: a name in `.message-meta`, or a visually hidden one (`sr-only`). `data-role` only changes the look.', 'Diga em texto quem escreveu cada mensagem: um nome em `.message-meta`, ou um escondido da tela (`sr-only`). `data-role` só muda a aparência.'),
      l('While an answer streams, keep `aria-busy="true"` on the message and remove it at the end, so the text is read once and whole.', 'Enquanto a resposta chega, mantenha `aria-busy="true"` na mensagem e tire no fim, para o texto ser lido uma vez e inteiro.'),
      l('Icon-only actions need an `aria-label`; the caret animation stops under `prefers-reduced-motion`.', 'Ações só com ícone precisam de `aria-label`; a animação do cursor para com `prefers-reduced-motion`.'),
    ],
    do: [
      l('Put text, lists, code blocks, tool calls and sources inside `.message-content`; they stack with the same gap.', 'Coloque texto, listas, blocos de código, chamadas de ferramenta e fontes dentro de `.message-content`; eles se empilham com o mesmo espaço.'),
      l('Offer a retry action next to a message marked `data-state="error"`.', 'Ofereça uma ação de tentar de novo ao lado de uma mensagem marcada com `data-state="error"`.'),
    ],
    dont: [l('Do not show who is speaking by side or color alone.', 'Não mostre quem está falando só pelo lado ou pela cor.')],
  },
  {
    id: 'composer', doc, base: ['.composer'],
    parts: ['composer-input', 'composer-attachments', 'composer-toolbar', 'composer-actions', 'composer-hint'],
    name: l('Composer', 'Campo de escrita'),
    description: l(
      'The message box of a chat: one bordered surface holding a `<textarea class="composer-input">` that grows with the text, optional attachments and a toolbar with the send button. It is a plain `<form>` and works without JavaScript; with `data-composer`, `ui.js` sends on Enter.',
      'A caixa de mensagem de uma conversa: uma superfície com borda que guarda um `<textarea class="composer-input">` que cresce com o texto, anexos opcionais e uma barra com o botão de enviar. É um `<form>` comum e funciona sem JavaScript; com `data-composer`, o `ui.js` envia no Enter.',
    ),
    attributes: [
      attr('data-composer', 'form.composer', 'Opt-in behavior: Enter submits the form and Shift+Enter breaks the line. An empty message is not sent, and on touch screens Enter keeps breaking the line.', 'Comportamento opcional: Enter envia o formulário e Shift+Enter quebra a linha. Mensagem vazia não é enviada, e em tela de toque o Enter segue quebrando a linha.'),
      attr('aria-busy="true"', '[data-composer]', 'An answer is being generated: Enter does not send until the attribute is removed.', 'Uma resposta está sendo gerada: o Enter não envia até o atributo sair.'),
      attr('aria-invalid="true"', '.composer-input', 'Error state: the whole box takes the danger border.', 'Estado de erro: a caixa inteira ganha a borda de perigo.'),
    ],
    script: true,
    a11y: [
      l('The textarea needs a label: a `<label>` (it can be `sr-only`) or an `aria-label`. The placeholder is not a label.', 'O textarea precisa de rótulo: um `<label>` (pode ser `sr-only`) ou um `aria-label`. O placeholder não é rótulo.'),
      l('The focus ring is drawn on the whole box while the textarea has focus; the buttons keep their own ring.', 'O anel de foco é desenhado na caixa inteira enquanto o textarea tem foco; os botões mantêm o próprio anel.'),
      l('With `ui.js`: Enter sends, Shift+Enter breaks the line, and Enter while composing text with an input method is left alone. Say the shortcut in `.composer-hint`.', 'Com o `ui.js`: Enter envia, Shift+Enter quebra a linha, e o Enter durante a composição de texto por um método de entrada não é tocado. Diga o atalho no `.composer-hint`.'),
      l('The send button is a real submit button with an `aria-label` when it has only an icon.', 'O botão de enviar é um botão de envio de verdade, com `aria-label` quando tem só ícone.'),
    ],
    do: [
      l('Start the textarea with `rows="1"`; it grows up to `--composer-max` and scrolls after that.', 'Comece o textarea com `rows="1"`; ele cresce até `--composer-max` e rola depois disso.'),
      l('While the answer is generated, swap the send button for a stop button and set `aria-busy="true"`.', 'Enquanto a resposta é gerada, troque o botão de enviar por um de parar e coloque `aria-busy="true"`.'),
    ],
    dont: [l('Do not put more than one primary button in the toolbar.', 'Não coloque mais de um botão primário na barra.')],
  },
  {
    id: 'tool-call', doc, base: ['.tool-call'], parts: ['tool-call-header', 'tool-call-name', 'tool-call-status', 'tool-call-body'],
    name: l('Tool call', 'Chamada de ferramenta'),
    description: l(
      'One step the assistant took (a search, a query, a file read) as a compact row with a status mark. On a `<details>` the row opens to show the input and the result; on a `<div>` it is a fixed line.',
      'Uma etapa que o assistente executou (uma busca, uma consulta, a leitura de um arquivo) como uma linha compacta com um sinal de estado. Num `<details>` a linha abre para mostrar a entrada e o resultado; num `<div>` é uma linha fixa.',
    ),
    attributes: [
      attr('data-state="running"', '.tool-call', 'State of the step: `running` (spinning mark), `done` (check) or `error` (cross and danger border). Without it the mark is a neutral dot.', 'Estado da etapa: `running` (sinal girando), `done` (visto) ou `error` (xis e borda de perigo). Sem ele o sinal é um ponto neutro.'),
      attr('open', 'details.tool-call', 'Native open state; it turns the chevron.', 'Estado aberto nativo; gira a seta.'),
    ],
    a11y: [
      l('The mark is drawn: write the state in `.tool-call-status` ("Running", "Done in 1.2 s", "Failed") so it is read and does not depend on color.', 'O sinal é desenho: escreva o estado em `.tool-call-status` ("Executando", "Concluído em 1,2 s", "Falhou") para ser lido e não depender de cor.'),
      l('On `<details>` the header is a native `<summary>`: focusable, toggled with Enter or Space, with the expanded state announced.', 'Em `<details>` o cabeçalho é um `<summary>` nativo: focável, alternado com Enter ou Espaço, com o estado expandido anunciado.'),
      l('The spinning mark slows down and the chevron stops animating under `prefers-reduced-motion`.', 'O sinal girando fica lento e a seta para de animar com `prefers-reduced-motion`.'),
    ],
    do: [l('Name the step with what it does, and show the input and the result in `.tool-call-body`.', 'Nomeie a etapa pelo que ela faz e mostre a entrada e o resultado no `.tool-call-body`.')],
    dont: [l('Do not leave a step in `running` after it ended; switch it to `done` or `error`.', 'Não deixe uma etapa em `running` depois que terminou; troque para `done` ou `error`.')],
  },
  {
    id: 'typing', doc, base: ['.typing'],
    name: l('Typing indicator', 'Indicador de escrita'),
    description: l('Three dots that rise in turn while the assistant prepares an answer that has not started to arrive.', 'Três pontos que sobem em sequência enquanto o assistente prepara uma resposta que ainda não começou a chegar.'),
    a11y: [
      l('It has no text: put `role="status"` on it with a visually hidden sentence ("The assistant is writing").', 'Não tem texto: coloque `role="status"` nele com uma frase escondida da tela ("O assistente está escrevendo").'),
      l('Under `prefers-reduced-motion` the dots stay still.', 'Com `prefers-reduced-motion` os pontos ficam parados.'),
    ],
    do: [l('Replace it with the message as soon as the first words arrive.', 'Troque pela mensagem assim que as primeiras palavras chegarem.')],
    dont: [l('Do not use it for a wait with known progress; that is a progress bar.', 'Não use para uma espera com progresso conhecido; isso é uma barra de progresso.')],
  },
  {
    id: 'citation', doc, base: ['.citation'],
    name: l('Citation', 'Referência'),
    description: l('A small numbered link inside the text that points to the source of a statement.', 'Um link pequeno e numerado dentro do texto que aponta para a fonte de uma afirmação.'),
    a11y: [
      l('It is a link: give it an `aria-label` that says what it is ("Source 2"), because a lone number says little out of context.', 'É um link: dê um `aria-label` que diga o que é ("Fonte 2"), porque um número sozinho diz pouco fora de contexto.'),
      l('Point its `href` to the `id` of the matching `.source`, which is highlighted when it becomes the target.', 'Aponte o `href` para o `id` da `.source` correspondente, que fica em destaque quando vira o alvo.'),
    ],
    do: [l('Place it right after the statement it supports.', 'Coloque logo depois da afirmação que ela sustenta.')],
    dont: [l('Do not cite a source that is not listed on the page.', 'Não cite uma fonte que não está listada na página.')],
  },
  {
    id: 'sources', doc, base: ['.sources'], parts: ['source', 'source-title', 'source-meta'],
    name: l('Sources', 'Fontes'),
    description: l('The list of sources of an answer, as a grid of small numbered cards. The number comes from the position in the list, so it matches the citations.', 'A lista de fontes de uma resposta, como uma grade de cartões pequenos e numerados. O número vem da posição na lista, então bate com as referências.'),
    a11y: [
      l('Use an `<ol>` so the count and the order are announced; each `.source` is a link with the title as its text.', 'Use um `<ol>` para a contagem e a ordem serem anunciadas; cada `.source` é um link com o título como texto.'),
      l('The number is generated content: the order of the list carries the same information.', 'O número é conteúdo gerado: a ordem da lista traz a mesma informação.'),
    ],
    do: [l('Give each source an `id` and keep the list in the order of the citations.', 'Dê um `id` a cada fonte e mantenha a lista na ordem das referências.')],
    dont: [l('Do not truncate the title to the point where two sources look the same.', 'Não corte o título a ponto de duas fontes parecerem a mesma.')],
  },
];
